import { describe, expect, it, vi } from 'vitest';

import { createAuthHttp, isSessionRejection, retryAfterSeconds } from './auth';
import { ApiError } from './errors';

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });

function setup(response: () => Response | Promise<Response>) {
  const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () =>
    response(),
  );
  return { http: createAuthHttp('http://api.test', fetchMock, 50), fetchMock };
}

describe('llamadas de sesión', () => {
  it('refresh: POST con cookie (credentials include) y X-Requested-With', async () => {
    const { http, fetchMock } = setup(() => json(200, { accessToken: 'nuevo' }));
    await expect(http.refresh()).resolves.toBe('nuevo');
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('http://api.test/api/v1/auth/refresh');
    expect(init).toMatchObject({
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    });
  });

  it('logout: POST con cookie y X-Requested-With; 204 sin cuerpo', async () => {
    const { http, fetchMock } = setup(() => new Response(null, { status: 204 }));
    await expect(http.logout()).resolves.toBeUndefined();
    expect(fetchMock.mock.calls[0]![1]).toMatchObject({
      method: 'POST',
      credentials: 'include',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    });
  });

  it('login: JSON con credentials include; me: Bearer sin cookies', async () => {
    const { http, fetchMock } = setup(() =>
      json(200, { accessToken: 't', user: { id: 'u' }, permissions: [] }),
    );
    await http.login({ email: 'a@b.test', password: 'x' });
    expect(fetchMock.mock.calls[0]![1]).toMatchObject({
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'a@b.test', password: 'x' }),
    });
    await http.me('t');
    expect(fetchMock.mock.calls[1]![1]).toMatchObject({
      credentials: 'omit',
      headers: { Authorization: 'Bearer t' },
    });
  });

  it('respuesta de error → ApiError con el código del backend', async () => {
    const { http } = setup(() =>
      json(401, { error: { code: 'SESSION_REVOKED', message: 'La sesión fue revocada.' } }),
    );
    const error = await http.refresh().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 401, code: 'SESSION_REVOKED' });
    expect(isSessionRejection(error)).toBe(true);
    expect(isSessionRejection(ApiError.network())).toBe(false);
  });

  it('429 con Retry-After legible → details.retryAfterSeconds', async () => {
    const { http } = setup(() =>
      json(
        429,
        { error: { code: 'RATE_LIMITED', message: 'Demasiadas' } },
        { 'Retry-After': '90' },
      ),
    );
    await expect(http.login({ email: 'a@b.test', password: 'x' })).rejects.toMatchObject({
      status: 429,
      details: { retryAfterSeconds: 90 },
    });
  });

  it('200 sin accessToken → error, nunca un token vacío', async () => {
    const { http } = setup(() => json(200, {}));
    await expect(http.refresh()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  });

  it('sin red o colgada (timeout) → NETWORK_ERROR (libera el lock)', async () => {
    const fetchMock = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(new Error('abort')));
        }),
    );
    const http = createAuthHttp('http://api.test', fetchMock, 20);
    await expect(http.refresh()).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  });

  it('retryAfterSeconds lee Retry-After o RateLimit (draft-7)', () => {
    expect(retryAfterSeconds(new Headers({ 'Retry-After': '30' }))).toBe(30);
    expect(retryAfterSeconds(new Headers({ RateLimit: 'limit=10, remaining=0, reset=840' }))).toBe(
      840,
    );
    expect(retryAfterSeconds(new Headers())).toBeUndefined();
  });
});
