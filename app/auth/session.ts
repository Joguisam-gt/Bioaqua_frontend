/**
 * Gestor de la sesión del panel (independiente de React).
 *
 * - El access token vive solo en memoria (`tokenStore`). El refresh token es una cookie HttpOnly que el
 *   JS nunca ve (Path `/api/v1/auth`).
 * - `refresh()` es single-flight en la pestaña (una promesa compartida) y va dentro del Web Lock
 *   `bioaqua-auth-refresh`, igual que login y logout: nunca hay dos peticiones simultáneas con la
 *   misma cookie (el backend lo trataría como reutilización y revocaría la sesión entera).
 * - Entre pestañas solo se difunden avisos (`login`, `logout`), nunca el token.
 * - `generation` sube al terminar la sesión: los resultados de peticiones iniciadas antes se descartan.
 */
import { createAuthHttp, type ApiUser, type AuthHttp } from '~/api/auth';
import { ApiError } from '~/api/errors';
import { tokenStore as defaultTokenStore } from '~/api/tokenStore';
import { env } from '~/config/env';

import { createCrossTab, type AuthMessage, type CrossTab } from './crossTab';
import { toPermissions, type Permission, type Role } from './permissions';

export type SessionStatus = 'checking' | 'authenticated' | 'anonymous';

/** Por qué terminó la sesión (para el mensaje del login y para decidir si se conserva `next`). */
export type EndReason = 'logout' | 'expired' | 'password-changed' | 'remote-logout';

export type SessionUser = { id: string; email: string; fullName: string; role: Role };

export type SessionSnapshot = Readonly<{
  status: SessionStatus;
  user: SessionUser | null;
  permissions: readonly Permission[];
  endReason: EndReason | null;
}>;

export const CHECKING_SNAPSHOT: SessionSnapshot = Object.freeze({
  status: 'checking',
  user: null,
  permissions: Object.freeze([]) as readonly Permission[],
  endReason: null,
});

type TokenStore = { get(): string | null; set(token: string): void; clear(): void };

export type SessionManager = {
  getSnapshot(): SessionSnapshot;
  subscribe(listener: () => void): () => void;
  /** Se llama cada vez que termina la sesión o cambia el usuario (p. ej. para vaciar la caché). */
  onEnd(listener: (reason: EndReason) => void): () => void;
  getAccessToken(): string | null;
  /** Escucha los avisos de otras pestañas (idempotente; solo en el navegador). */
  start(): void;
  /** Recupera la sesión en silencio al entrar al panel (solo actúa en estado `checking`). */
  bootstrap(): Promise<void>;
  /** Pide un access token nuevo con la cookie. Lanza `ApiError` (401/403 = sesión rechazada). */
  refresh(): Promise<string>;
  login(email: string, password: string): Promise<void>;
  logout(): Promise<void>;
  /** El servidor rechazó la sesión: limpiar y avisar a las demás pestañas. */
  expire(): void;
  /** `POST /auth/password` devolvió 204: el backend revocó todas las sesiones. */
  passwordChanged(): void;
};

const sessionEnded = () => new ApiError(401, 'SESSION_ENDED', 'La sesión terminó.');

function toSessionUser(user: ApiUser | undefined): SessionUser {
  if (!user?.id || !user.email || !user.role) {
    throw new ApiError(502, 'INVALID_RESPONSE', 'Respuesta inesperada del servidor.');
  }
  return { id: user.id, email: user.email, fullName: user.fullName || user.email, role: user.role };
}

/** `sub` del JWT sin verificar la firma (solo para detectar un cambio de usuario; el servidor verifica). */
export function jwtSubject(token: string): string | null {
  try {
    const part = token.split('.')[1];
    if (!part) return null;
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
    const sub = (JSON.parse(json) as { sub?: unknown }).sub;
    return typeof sub === 'string' ? sub : null;
  } catch {
    return null;
  }
}

export function createSessionManager(deps: {
  http: AuthHttp;
  tokens?: TokenStore;
  crossTab?: CrossTab;
}): SessionManager {
  const { http, tokens = defaultTokenStore, crossTab = createCrossTab() } = deps;

  let snapshot: SessionSnapshot = CHECKING_SNAPSHOT;
  const listeners = new Set<() => void>();
  const endListeners = new Set<(reason: EndReason) => void>();
  let generation = 0;
  let refreshing: Promise<string> | null = null;
  let bootstrapping: Promise<void> | null = null;
  let started = false;

  function set(next: SessionSnapshot) {
    snapshot = next;
    listeners.forEach((l) => l());
  }

  function setAuthenticated(profile: { user: SessionUser; permissions: Permission[] }) {
    set({ status: 'authenticated', ...profile, endReason: null });
  }

  async function loadProfile(token: string) {
    const { user, permissions } = await http.me(token);
    return { user: toSessionUser(user), permissions: toPermissions(permissions) };
  }

  function endSession(reason: EndReason, broadcast: boolean) {
    const wasAnonymous = snapshot.status === 'anonymous';
    generation++;
    tokens.clear();
    if (!wasAnonymous) {
      set({ status: 'anonymous', user: null, permissions: [], endReason: reason });
      endListeners.forEach((l) => l(reason));
    }
    if (broadcast && !wasAnonymous) crossTab.post({ type: 'logout' });
  }

  /** Refresca y carga el perfil; si la sesión sigue en la misma generación, queda autenticada. */
  async function recover(): Promise<boolean> {
    const gen = generation;
    try {
      const token = await refreshNow();
      const profile = await loadProfile(token);
      if (gen !== generation) return false;
      setAuthenticated(profile);
      return true;
    } catch {
      return false;
    }
  }

  /** Otro usuario inició sesión en este navegador: no mostrar datos del anterior. */
  function switchUser() {
    generation++;
    tokens.clear();
    endListeners.forEach((l) => l('remote-logout'));
    set(CHECKING_SNAPSHOT);
    void recover().then((ok) => {
      if (!ok && snapshot.status === 'checking') {
        set({ status: 'anonymous', user: null, permissions: [], endReason: 'remote-logout' });
      }
    });
  }

  function onMessage(message: AuthMessage) {
    if (message.type === 'logout') {
      endSession('remote-logout', false);
      return;
    }
    // Inicio de sesión en otra pestaña: esta lo recupera con la cookie (por turnos, con el lock).
    if (snapshot.status === 'anonymous') void recover();
    else if (snapshot.status === 'authenticated' && snapshot.user?.id !== message.userId) {
      switchUser();
    }
  }

  function start() {
    if (started || typeof window === 'undefined') return;
    started = true;
    crossTab.subscribe(onMessage);
  }

  /** Refresh público (middleware): sin sesión no se refresca (p. ej. una petición que vuelve tras el logout). */
  function refresh(): Promise<string> {
    if (snapshot.status === 'anonymous') return Promise.reject(sessionEnded());
    return refreshNow();
  }

  function refreshNow(): Promise<string> {
    if (refreshing) return refreshing;
    const gen = generation;
    const promise = (async () => {
      try {
        const token = await crossTab.withLock(() => http.refresh());
        // La sesión terminó (logout local o remoto) mientras se refrescaba: se descarta el token.
        if (gen !== generation) throw sessionEnded();
        tokens.set(token);
        const sub = jwtSubject(token);
        if (snapshot.status === 'authenticated' && sub && sub !== snapshot.user?.id) {
          // La cookie ya es de otro usuario (inicio de sesión en otra pestaña).
          queueMicrotask(switchUser);
          throw sessionEnded();
        }
        return token;
      } finally {
        refreshing = null;
      }
    })();
    refreshing = promise;
    return promise;
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    onEnd(listener) {
      endListeners.add(listener);
      return () => endListeners.delete(listener);
    },
    getAccessToken: () => tokens.get(),
    start,
    bootstrap() {
      start();
      if (snapshot.status !== 'checking') return Promise.resolve();
      if (bootstrapping) return bootstrapping;
      const promise = (async () => {
        try {
          const ok = await recover();
          // Sin sesión (o API caída): anónimo, SIN avisar a otras pestañas (no es un logout).
          if (!ok && snapshot.status === 'checking') {
            set({ status: 'anonymous', user: null, permissions: [], endReason: null });
          }
        } finally {
          bootstrapping = null;
        }
      })();
      bootstrapping = promise;
      return promise;
    },
    refresh,
    async login(email, password) {
      const { accessToken } = await crossTab.withLock(() => http.login({ email, password }));
      const profile = await loadProfile(accessToken);
      generation++;
      tokens.set(accessToken);
      setAuthenticated(profile);
      crossTab.post({ type: 'login', userId: profile.user.id });
    },
    async logout() {
      // Primero lo local (ninguna petición más con el token) y el aviso a las demás pestañas.
      endSession('logout', true);
      try {
        // Con el lock: si otra pestaña está rotando la cookie, se revoca la ya rotada.
        await crossTab.withLock(() => http.logout());
      } catch {
        // Sin red: la cookie puede seguir válida en el servidor hasta que caduque (ver CLAUDE.md).
      }
    },
    expire: () => endSession('expired', true),
    passwordChanged: () => endSession('password-changed', true),
  };
}

/** Sesión única de la app. */
export const session: SessionManager = createSessionManager({ http: createAuthHttp(env.apiUrl) });
