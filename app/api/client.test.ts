import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createFakeAuthServer,
  createMockLocks,
  createTab,
  flush,
  MockBroadcastChannel,
} from '../../tests/authMocks';
import { ApiError } from './errors';
import { createApiClient } from './client';
import { tokenStore } from './tokenStore';

describe('tokenStore', () => {
  afterEach(() => tokenStore.clear());

  it('guarda, lee y borra el token en memoria', () => {
    expect(tokenStore.get()).toBeNull();
    tokenStore.set('abc');
    expect(tokenStore.get()).toBe('abc');
    tokenStore.clear();
    expect(tokenStore.get()).toBeNull();
  });

  it('no usa localStorage', () => {
    tokenStore.set('abc');
    expect(localStorage.length).toBe(0);
  });
});

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const apiError = (status: number, code: string) => json(status, { error: { code, message: code } });

type FetchMock = ReturnType<typeof vi.fn<(req: Request) => Promise<Response>>>;

function stubFetch(impl: (req: Request, n: number) => Response | Promise<Response>): FetchMock {
  let n = 0;
  const fetchMock = vi.fn<(req: Request) => Promise<Response>>(async (req) => impl(req, n++));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** Puerto de sesión simulado (sin servidor de auth). */
function fakePort(initial: string | null = 'old') {
  let token = initial;
  return {
    getAccessToken: () => token,
    refresh: vi.fn(async () => {
      token = 'new';
      return 'new';
    }),
    expire: vi.fn(() => {
      token = null;
    }),
    setToken: (t: string | null) => {
      token = t;
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('middleware de Authorization', () => {
  it('añade Bearer cuando hay token y usa credentials include', async () => {
    const fetchMock = stubFetch(() => json(200, { user: {}, permissions: [] }));
    await createApiClient('http://api.test', fakePort('tok123')).GET('/api/v1/auth/me');
    const req = fetchMock.mock.calls[0]![0];
    expect(req.headers.get('Authorization')).toBe('Bearer tok123');
    expect(req.credentials).toBe('include');
  });

  it('no añade la cabecera sin token', async () => {
    const fetchMock = stubFetch(() => json(200, {}));
    await createApiClient('http://api.test', fakePort(null)).GET('/api/v1/auth/me');
    expect(fetchMock.mock.calls[0]![0].headers.has('Authorization')).toBe(false);
  });
});

describe('401 TOKEN_EXPIRED → refresh y un solo reintento', () => {
  it('refresca y reintenta la petición original con el token nuevo y el MISMO body', async () => {
    const fetchMock = stubFetch((_req, n) =>
      n === 0 ? apiError(401, 'TOKEN_EXPIRED') : new Response(null, { status: 204 }),
    );
    const port = fakePort();
    const client = createApiClient('http://api.test', port);
    const body = { currentPassword: 'actual-1234567', newPassword: 'nueva-123456789' };
    const result = await client.POST('/api/v1/auth/password', { body });

    expect(result.response.status).toBe(204);
    expect(port.refresh).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [first, retry] = fetchMock.mock.calls.map((c) => c[0]);
    expect(first!.headers.get('Authorization')).toBe('Bearer old');
    expect(retry!.headers.get('Authorization')).toBe('Bearer new');
    expect(retry!.method).toBe('POST');
    expect(retry!.url).toBe('http://api.test/api/v1/auth/password');
    expect(JSON.parse(await retry!.text())).toEqual(body);
  });

  it('no reintenta en bucle: si el reintento vuelve a dar TOKEN_EXPIRED, se devuelve el error', async () => {
    const fetchMock = stubFetch(() => apiError(401, 'TOKEN_EXPIRED'));
    const port = fakePort();
    const result = await createApiClient('http://api.test', port).GET('/api/v1/auth/me');
    expect(result.response.status).toBe(401);
    expect(port.refresh).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('si otra petición ya refrescó, reintenta con el token actual sin otro refresh', async () => {
    const port = fakePort();
    stubFetch((req, n) => {
      if (n === 0) {
        port.setToken('ya-nuevo'); // otra petición refrescó mientras esta viajaba
        return apiError(401, 'TOKEN_EXPIRED');
      }
      return json(200, { seen: req.headers.get('Authorization') });
    });
    const result = await createApiClient('http://api.test', port).GET('/api/v1/auth/me');
    expect(port.refresh).not.toHaveBeenCalled();
    expect(result.data).toEqual({ seen: 'Bearer ya-nuevo' });
  });

  it('refresh rechazado (401) → termina la sesión y devuelve el 401 original', async () => {
    const fetchMock = stubFetch(() => apiError(401, 'TOKEN_EXPIRED'));
    const port = fakePort();
    port.refresh.mockRejectedValueOnce(new ApiError(401, 'SESSION_REVOKED', 'revocada'));
    const result = await createApiClient('http://api.test', port).GET('/api/v1/auth/me');
    expect(result.response.status).toBe(401);
    expect(port.expire).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('refresh con fallo transitorio (red) → NO cierra la sesión', async () => {
    stubFetch(() => apiError(401, 'TOKEN_EXPIRED'));
    const port = fakePort();
    port.refresh.mockRejectedValueOnce(ApiError.network());
    await createApiClient('http://api.test', port).GET('/api/v1/auth/me');
    expect(port.expire).not.toHaveBeenCalled();
  });
});

describe('otros 401', () => {
  it('SESSION_REVOKED con token → termina la sesión sin refresh', async () => {
    stubFetch(() => apiError(401, 'SESSION_REVOKED'));
    const port = fakePort();
    await createApiClient('http://api.test', port).GET('/api/v1/auth/me');
    expect(port.refresh).not.toHaveBeenCalled();
    expect(port.expire).toHaveBeenCalledTimes(1);
  });

  it('INVALID_CREDENTIALS (contraseña actual mala) no toca la sesión', async () => {
    stubFetch(() => apiError(401, 'INVALID_CREDENTIALS'));
    const port = fakePort();
    await createApiClient('http://api.test', port).POST('/api/v1/auth/password', {
      body: { currentPassword: 'a', newPassword: 'b' },
    });
    expect(port.refresh).not.toHaveBeenCalled();
    expect(port.expire).not.toHaveBeenCalled();
  });

  it('un 401 de una petición sin token no hace nada', async () => {
    stubFetch(() => apiError(401, 'UNAUTHORIZED'));
    const port = fakePort(null);
    await createApiClient('http://api.test', port).GET('/api/v1/auth/me');
    expect(port.refresh).not.toHaveBeenCalled();
    expect(port.expire).not.toHaveBeenCalled();
  });
});

describe('integración con el gestor de sesión real', () => {
  beforeEach(() => MockBroadcastChannel.reset());

  it('N peticiones concurrentes con token expirado → 1 refresh de red y N reintentos', async () => {
    const server = createFakeAuthServer({ latencyMs: 10 });
    const { session, http } = createTab(server, createMockLocks().locks);
    await session.login('admin@bioaqua.test', 'x');
    const expired = session.getAccessToken();

    const fetchMock = stubFetch((req) =>
      req.headers.get('Authorization') === `Bearer ${expired}`
        ? apiError(401, 'TOKEN_EXPIRED')
        : json(200, { ok: true }),
    );
    const client = createApiClient('http://api.test', session);
    const results = await Promise.all(
      Array.from({ length: 5 }, () => client.GET('/api/v1/auth/me')),
    );

    expect(http.refresh).toHaveBeenCalledTimes(1);
    expect(results.every((r) => r.response.status === 200)).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(10);
    expect(server.familyRevoked).toBe(false);
  });

  it('si el refresh falla: limpia la sesión y avisa logout a las demás pestañas', async () => {
    const server = createFakeAuthServer();
    const locks = createMockLocks().locks;
    const a = createTab(server, locks);
    await a.session.login('admin@bioaqua.test', 'x');
    const b = createTab(server, locks);
    await b.session.bootstrap();
    a.http.refresh.mockRejectedValueOnce(new ApiError(401, 'SESSION_REVOKED', 'revocada'));

    stubFetch(() => apiError(401, 'TOKEN_EXPIRED'));
    const result = await createApiClient('http://api.test', a.session).GET('/api/v1/auth/me');
    await flush();

    expect(result.response.status).toBe(401);
    expect(a.session.getSnapshot()).toMatchObject({ status: 'anonymous', endReason: 'expired' });
    expect(a.session.getAccessToken()).toBeNull();
    expect(MockBroadcastChannel.sent).toContainEqual({ type: 'logout' });
    expect(b.session.getSnapshot().status).toBe('anonymous');
  });
});
