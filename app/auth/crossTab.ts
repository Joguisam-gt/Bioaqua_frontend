/**
 * Coordinación entre pestañas del mismo origen.
 *
 * - **Web Locks** (`bioaqua-auth-refresh`): exclusión mutua para todo lo que presenta o cambia la cookie
 *   de refresh (refresh, login, logout). El backend rota el refresh token en cada uso y trata un token
 *   ya rotado como robo (revoca toda la familia): dos refresh simultáneos con la misma cookie cierran la
 *   sesión. Con el lock, la pestaña que espera refresca después, con la cookie ya rotada.
 * - **BroadcastChannel** (`bioaqua-auth`): solo avisos sin secretos (`login`, `logout`). El access token
 *   NO se difunde (ver CLAUDE.md, "Sesión").
 */

export const AUTH_LOCK_NAME = 'bioaqua-auth-refresh';
export const AUTH_CHANNEL_NAME = 'bioaqua-auth';

export type AuthMessage = { type: 'logout' } | { type: 'login'; userId: string };

export type CrossTab = {
  /** Ejecuta `fn` en exclusión mutua con las demás pestañas (o solo en esta si no hay Web Locks). */
  withLock<T>(fn: () => Promise<T>): Promise<T>;
  post(message: AuthMessage): void;
  /** Suscribe a los mensajes de OTRAS pestañas. Devuelve la función para desuscribirse. */
  subscribe(listener: (message: AuthMessage) => void): () => void;
};

/** Valida la forma del mensaje (aunque el canal es del mismo origen, no se confía a ciegas). */
export function parseAuthMessage(data: unknown): AuthMessage | null {
  if (!data || typeof data !== 'object') return null;
  const m = data as Record<string, unknown>;
  if (m.type === 'logout') return { type: 'logout' };
  if (m.type === 'login' && typeof m.userId === 'string' && m.userId.length <= 64) {
    return { type: 'login', userId: m.userId };
  }
  return null;
}

/** Mutex local (cola de promesas): respaldo cuando el navegador no tiene Web Locks. */
function createLocalMutex() {
  let tail: Promise<unknown> = Promise.resolve();
  return function run<T>(fn: () => Promise<T>): Promise<T> {
    const result = tail.then(fn, fn);
    tail = result.catch(() => undefined);
    return result;
  };
}

type Env = {
  locks?: Pick<LockManager, 'request'> | undefined;
  createChannel?: ((name: string) => BroadcastChannel) | undefined;
};

function browserEnv(): Env {
  if (typeof window === 'undefined') return {};
  return {
    locks: typeof navigator !== 'undefined' ? navigator.locks : undefined,
    createChannel:
      typeof BroadcastChannel === 'function' ? (name) => new BroadcastChannel(name) : undefined,
  };
}

/**
 * Crea el coordinador. Todo es perezoso: no toca `navigator` ni abre el canal hasta el primer uso
 * (en el prerender de Node no debe abrirse un BroadcastChannel, que mantendría vivo el proceso).
 */
export function createCrossTab(getEnv: () => Env = browserEnv): CrossTab {
  const localMutex = createLocalMutex();
  const listeners = new Set<(message: AuthMessage) => void>();
  let channel: BroadcastChannel | null | undefined;

  function getChannel(): BroadcastChannel | null {
    if (channel !== undefined) return channel;
    const create = getEnv().createChannel;
    channel = create ? create(AUTH_CHANNEL_NAME) : null;
    if (channel) {
      channel.onmessage = (event: MessageEvent) => {
        const message = parseAuthMessage(event.data);
        if (message) listeners.forEach((l) => l(message));
      };
    }
    return channel;
  }

  return {
    withLock<T>(fn: () => Promise<T>): Promise<T> {
      const locks = getEnv().locks;
      if (locks && typeof locks.request === 'function') {
        return locks.request(AUTH_LOCK_NAME, { mode: 'exclusive' }, () => fn()) as Promise<T>;
      }
      // Sin Web Locks (navegadores muy antiguos): solo se serializa dentro de la pestaña.
      return localMutex(fn);
    },
    post(message) {
      try {
        getChannel()?.postMessage(message);
      } catch {
        // Canal cerrado o no disponible: el aviso entre pestañas es una mejora, no un requisito.
      }
    },
    subscribe(listener) {
      getChannel();
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
