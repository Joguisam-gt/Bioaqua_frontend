import { ApiError } from './errors';
import type { components } from './schema';

/**
 * Llamadas HTTP de la sesión (login, refresh, logout, /auth/me) con `fetch` directo, FUERA del
 * cliente `api`: no pasan por el middleware de reintento (un refresh no puede disparar otro refresh).
 */

export type ApiUser = components['schemas']['User'];
export type LoginRequest = components['schemas']['LoginRequest'];
type LoginResponse = components['schemas']['LoginResponse'];
type RefreshResponse = components['schemas']['RefreshResponse'];
type Profile = components['schemas']['Profile'];

/** Cabecera anti-CSRF que exige el backend en /auth/refresh y /auth/logout. */
export const CSRF_HEADERS = { 'X-Requested-With': 'XMLHttpRequest' } as const;

/** Tope por petición: el lock entre pestañas no debe quedar retenido por una petición colgada. */
export const AUTH_TIMEOUT_MS = 15_000;

export type AuthHttp = {
  login(body: LoginRequest): Promise<{ accessToken: string; user: ApiUser | undefined }>;
  refresh(): Promise<string>;
  logout(): Promise<void>;
  me(accessToken: string): Promise<{ user: ApiUser | undefined; permissions: unknown }>;
};

type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

/** `true` si el servidor rechazó la sesión (401/403): no tiene sentido reintentar el refresh. */
export function isSessionRejection(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 401 || error.status === 403);
}

/** Segundos de espera de un 429 (`Retry-After` o `RateLimit: ..., reset=N`), si el navegador los expone. */
export function retryAfterSeconds(headers: Headers): number | undefined {
  const retryAfter = headers.get('Retry-After');
  if (retryAfter && /^\d+$/.test(retryAfter.trim())) return Number(retryAfter.trim());
  const reset = /(?:^|[;,\s])reset=(\d+)/.exec(headers.get('RateLimit') ?? '');
  return reset ? Number(reset[1]) : undefined;
}

function invalidResponse(): ApiError {
  return new ApiError(502, 'INVALID_RESPONSE', 'Respuesta inesperada del servidor.');
}

export function createAuthHttp(
  baseUrl: string,
  fetchImpl: FetchLike = (input, init) => globalThis.fetch(input, init),
  timeoutMs: number = AUTH_TIMEOUT_MS,
): AuthHttp {
  async function call<T>(path: string, init: RequestInit): Promise<T | undefined> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      let res: Response;
      try {
        res = await fetchImpl(`${baseUrl}${path}`, {
          cache: 'no-store',
          ...init,
          signal: controller.signal,
        });
      } catch {
        throw ApiError.network();
      }
      if (!res.ok) {
        const body: unknown = await res.json().catch(() => undefined);
        const error = ApiError.fromResponse(res.status, body);
        if (res.status === 429) {
          const seconds = retryAfterSeconds(res.headers);
          if (seconds !== undefined) {
            throw new ApiError(429, error.code, error.message, { retryAfterSeconds: seconds });
          }
        }
        throw error;
      }
      if (res.status === 204) return undefined;
      try {
        return (await res.json()) as T;
      } catch {
        throw invalidResponse();
      }
    } finally {
      clearTimeout(timer);
    }
  }

  const requireToken = (token: unknown): string => {
    if (typeof token !== 'string' || token.length === 0) throw invalidResponse();
    return token;
  };

  return {
    async login(body) {
      const data = await call<LoginResponse>('/api/v1/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      return { accessToken: requireToken(data?.accessToken), user: data?.user };
    },
    async refresh() {
      const data = await call<RefreshResponse>('/api/v1/auth/refresh', {
        method: 'POST',
        credentials: 'include',
        headers: { ...CSRF_HEADERS },
      });
      return requireToken(data?.accessToken);
    },
    async logout() {
      await call<never>('/api/v1/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: { ...CSRF_HEADERS },
      });
    },
    async me(accessToken) {
      // Sin cookies: /auth/me solo necesita el Bearer.
      const data = await call<Profile>('/api/v1/auth/me', {
        method: 'GET',
        credentials: 'omit',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      return { user: data?.user, permissions: data?.permissions };
    },
  };
}
