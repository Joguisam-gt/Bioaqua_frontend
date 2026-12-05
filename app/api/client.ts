import createClient, { type Middleware } from 'openapi-fetch';

import { isSessionRejection } from '~/api/auth';
import { session as defaultSession, type SessionManager } from '~/auth/session';
import { env } from '~/config/env';

import { ApiError } from './errors';
import type { paths } from './schema';

type SessionPort = Pick<SessionManager, 'getAccessToken' | 'refresh' | 'expire'>;

async function errorCode(response: Response): Promise<string | undefined> {
  try {
    const body = (await response.clone().json()) as { error?: { code?: unknown } };
    return typeof body?.error?.code === 'string' ? body.error.code : undefined;
  } catch {
    return undefined;
  }
}

const bearerOf = (request: Request) =>
  request.headers.get('Authorization')?.replace(/^Bearer /, '') ?? null;

// 401 que significan "la sesión ya no vale" (token revocado o inválido): no se arreglan con refresh.
const SESSION_LOST = new Set(['SESSION_REVOKED', 'UNAUTHORIZED']);

/**
 * Middleware de sesión:
 * - Añade `Authorization: Bearer <token>` si hay token en memoria.
 * - Ante `401 TOKEN_EXPIRED` hace refresh (single-flight, con lock entre pestañas) y reintenta UNA vez
 *   la petición original. El reintento usa una copia hecha ANTES de enviar (el body del original ya se
 *   consumió) y sale por `fetch` directo, sin volver a pasar por este middleware: no hay bucles.
 * - Si el refresh es rechazado (401/403), o la API responde `SESSION_REVOKED`/`UNAUTHORIZED` a una
 *   petición con token, termina la sesión (limpia, avisa a otras pestañas; la guarda lleva al login).
 * - Ante un fallo transitorio del refresh (red, 5xx) devuelve el 401 original sin cerrar la sesión.
 */
export function createAuthMiddleware(sessionPort: SessionPort = defaultSession): Middleware {
  // Copia de cada petición con token, para poder reintentarla.
  const replayable = new WeakMap<Request, Request>();

  return {
    onRequest({ request }) {
      const token = sessionPort.getAccessToken();
      if (token) {
        request.headers.set('Authorization', `Bearer ${token}`);
        replayable.set(request, request.clone());
      }
      return request;
    },
    async onResponse({ request, response, options }) {
      const backup = replayable.get(request);
      replayable.delete(request);
      if (response.status !== 401 || !backup) return undefined;

      const code = await errorCode(response);
      if (code && SESSION_LOST.has(code)) {
        sessionPort.expire();
        return undefined;
      }
      if (code !== 'TOKEN_EXPIRED') return undefined;

      let token: string;
      try {
        // Si otra petición ya refrescó mientras esta viajaba, basta con el token actual.
        const current = sessionPort.getAccessToken();
        token = current && current !== bearerOf(request) ? current : await sessionPort.refresh();
      } catch (error) {
        if (isSessionRejection(error)) sessionPort.expire();
        return undefined;
      }

      backup.headers.set('Authorization', `Bearer ${token}`);
      let retried: Response;
      try {
        retried = await options.fetch(backup);
      } catch {
        throw ApiError.network();
      }
      if (retried.status === 401) {
        const retryCode = await errorCode(retried);
        if (retryCode && SESSION_LOST.has(retryCode)) sessionPort.expire();
      }
      return retried;
    },
    onError() {
      return ApiError.network();
    },
  };
}

export function createApiClient(baseUrl: string = env.apiUrl, sessionPort?: SessionPort) {
  const client = createClient<paths>({
    baseUrl,
    credentials: 'include',
    // Se resuelve en cada llamada (permite simular `fetch` en las pruebas).
    fetch: (input: Request) => globalThis.fetch(input),
  });
  client.use(createAuthMiddleware(sessionPort));
  return client;
}

export const api = createApiClient();
