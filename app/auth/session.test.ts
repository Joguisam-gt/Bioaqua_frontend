import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '~/api/errors';

import {
  createFakeAuthServer,
  createMockLocks,
  createTab,
  fakeJwt,
  flush,
  MockBroadcastChannel,
  USERS,
} from '../../tests/authMocks';
import { AUTH_LOCK_NAME, parseAuthMessage } from './crossTab';
import { jwtSubject } from './session';

beforeEach(() => MockBroadcastChannel.reset());
afterEach(() => vi.restoreAllMocks());

async function loggedInTab(
  server = createFakeAuthServer(),
  locks: LockManager | undefined = createMockLocks().locks,
) {
  const tab = createTab(server, locks);
  await tab.session.login('admin@bioaqua.test', 'x');
  return { ...tab, server };
}

describe('refresh single-flight', () => {
  it('N llamadas concurrentes en la pestaña → un solo refresh de red y el mismo token', async () => {
    const { session, http } = await loggedInTab();
    const results = await Promise.all(Array.from({ length: 8 }, () => session.refresh()));
    expect(http.refresh).toHaveBeenCalledTimes(1);
    expect(new Set(results).size).toBe(1);
    expect(session.getAccessToken()).toBe(results[0]);
  });

  it('tras resolverse, un refresh posterior vuelve a llamar a la red', async () => {
    const { session, http } = await loggedInTab();
    await session.refresh();
    await session.refresh();
    expect(http.refresh).toHaveBeenCalledTimes(2);
  });

  it('el refresh va dentro del Web Lock bioaqua-auth-refresh', async () => {
    const mock = createMockLocks();
    const { session } = await loggedInTab(createFakeAuthServer(), mock.locks);
    mock.request.mockClear();
    await session.refresh();
    expect(mock.request).toHaveBeenCalledWith(
      AUTH_LOCK_NAME,
      { mode: 'exclusive' },
      expect.any(Function),
    );
  });

  it('sin sesión (anónimo) no se refresca', async () => {
    const { session, http } = await loggedInTab();
    session.expire();
    await expect(session.refresh()).rejects.toMatchObject({ code: 'SESSION_ENDED' });
    expect(http.refresh).not.toHaveBeenCalled();
  });
});

describe('coordinación entre pestañas', () => {
  it('con Web Locks, dos pestañas que refrescan a la vez no revocan la sesión', async () => {
    const server = createFakeAuthServer({ latencyMs: 10 });
    const mock = createMockLocks();
    const a = await loggedInTab(server, mock.locks);
    const b = createTab(server, mock.locks);
    await b.session.bootstrap(); // B recupera la sesión con la cookie
    expect(b.session.getSnapshot().status).toBe('authenticated');

    const [ta, tb] = await Promise.all([a.session.refresh(), b.session.refresh()]);
    expect(server.familyRevoked).toBe(false);
    expect(ta).not.toBe(tb); // cada pestaña refresca con la cookie ya rotada por la otra
    expect(mock.maxConcurrent()).toBe(1);
  });

  it('control: sin Web Locks dos pestañas a la vez provocan la revocación (motivo del lock)', async () => {
    const server = createFakeAuthServer({ latencyMs: 10 });
    const a = await loggedInTab(server, undefined);
    const b = createTab(server, undefined);
    await b.session.bootstrap();
    const results = await Promise.allSettled([a.session.refresh(), b.session.refresh()]);
    expect(results.some((r) => r.status === 'rejected')).toBe(true);
    expect(server.familyRevoked).toBe(true);
  });

  it('sin Web Locks el respaldo serializa login, refresh y logout dentro de la pestaña', async () => {
    const server = createFakeAuthServer({ latencyMs: 5 });
    const { session } = await loggedInTab(server, undefined);
    const [refreshed] = await Promise.allSettled([session.refresh(), session.logout()]);
    // El refresh terminó antes que el logout (mutex), pero su token se descarta: la sesión ya cerró.
    expect(refreshed).toMatchObject({ status: 'rejected', reason: { code: 'SESSION_ENDED' } });
    expect(server.familyRevoked).toBe(false);
    expect(server.cookie).toBeNull();
    expect(session.getAccessToken()).toBeNull();
  });

  it('el access token NO viaja por BroadcastChannel', async () => {
    const { session } = await loggedInTab();
    const token = await session.refresh();
    session.expire();
    const sent = JSON.stringify(MockBroadcastChannel.sent);
    expect(sent).not.toContain(token);
    expect(MockBroadcastChannel.sent).toEqual([
      { type: 'login', userId: USERS.admin.id },
      { type: 'logout' },
    ]);
  });

  it('un login en otra pestaña hace que la pestaña anónima recupere la sesión', async () => {
    const server = createFakeAuthServer();
    const mock = createMockLocks();
    const b = createTab(server, mock.locks);
    await b.session.bootstrap();
    expect(b.session.getSnapshot().status).toBe('anonymous');

    await loggedInTab(server, mock.locks);
    await flush();
    await flush();
    expect(b.session.getSnapshot()).toMatchObject({
      status: 'authenticated',
      user: { id: USERS.admin.id },
    });
  });

  it('si otra pestaña inicia sesión con OTRO usuario, esta vacía caché y recarga el perfil', async () => {
    const server = createFakeAuthServer({ who: 'admin' });
    const mock = createMockLocks();
    const a = await loggedInTab(server, mock.locks);
    const onEnd = vi.fn();
    a.session.onEnd(onEnd);

    server.setUser('ventas');
    const b = createTab(server, mock.locks);
    await b.session.login('ven@bioaqua.test', 'x');
    await flush();
    await flush();
    expect(onEnd).toHaveBeenCalledWith('remote-logout');
    expect(a.session.getSnapshot()).toMatchObject({
      status: 'authenticated',
      user: { id: USERS.ventas.id },
      permissions: ['crm:access'],
    });
  });
});

describe('fin de sesión', () => {
  it('logout: limpia token, avisa a otras pestañas y revoca en el servidor con el lock', async () => {
    const server = createFakeAuthServer();
    const mock = createMockLocks();
    const a = await loggedInTab(server, mock.locks);
    const b = createTab(server, mock.locks);
    await b.session.bootstrap();
    const onEnd = vi.fn();
    a.session.onEnd(onEnd);

    await a.session.logout();
    await flush();
    expect(a.session.getAccessToken()).toBeNull();
    expect(a.session.getSnapshot()).toMatchObject({ status: 'anonymous', endReason: 'logout' });
    expect(onEnd).toHaveBeenCalledWith('logout');
    expect(a.http.logout).toHaveBeenCalledTimes(1);
    expect(server.cookie).toBeNull();
    expect(b.session.getSnapshot()).toMatchObject({
      status: 'anonymous',
      endReason: 'remote-logout',
    });
    expect(b.session.getAccessToken()).toBeNull();
  });

  it('logout sin red: igual cierra la sesión local', async () => {
    const { session, http } = await loggedInTab();
    http.logout.mockRejectedValueOnce(ApiError.network());
    await session.logout();
    expect(session.getSnapshot().status).toBe('anonymous');
  });

  it('expire: anónimo con motivo "expired" y aviso a las demás pestañas', async () => {
    const server = createFakeAuthServer();
    const mock = createMockLocks();
    const a = await loggedInTab(server, mock.locks);
    const b = createTab(server, mock.locks);
    await b.session.bootstrap();
    a.session.expire();
    await flush();
    expect(a.session.getSnapshot()).toMatchObject({ status: 'anonymous', endReason: 'expired' });
    expect(b.session.getSnapshot().status).toBe('anonymous');
  });

  it('un refresh en curso cuando termina la sesión se descarta (no deja token)', async () => {
    const { session } = await loggedInTab(createFakeAuthServer({ latencyMs: 20 }));
    const pending = session.refresh();
    session.expire();
    await expect(pending).rejects.toMatchObject({ code: 'SESSION_ENDED' });
    expect(session.getAccessToken()).toBeNull();
  });

  it('passwordChanged: anónimo con motivo "password-changed"', async () => {
    const { session } = await loggedInTab();
    session.passwordChanged();
    expect(session.getSnapshot()).toMatchObject({
      status: 'anonymous',
      endReason: 'password-changed',
    });
  });
});

describe('bootstrap', () => {
  it('con cookie válida queda autenticado con usuario y permisos de /auth/me', async () => {
    const server = createFakeAuthServer({ who: 'mercadeo' });
    server.openSession();
    const { session, http } = createTab(server, createMockLocks().locks);
    expect(session.getSnapshot().status).toBe('checking');
    await Promise.all([session.bootstrap(), session.bootstrap()]);
    expect(http.refresh).toHaveBeenCalledTimes(1);
    expect(session.getSnapshot()).toMatchObject({
      status: 'authenticated',
      user: { email: USERS.mercadeo.email, role: 'MERCADEO' },
      permissions: ['blog:manage', 'catalog:manage', 'distributors:manage', 'media:manage'],
    });
  });

  it('sin cookie queda anónimo y NO avisa logout a otras pestañas', async () => {
    const { session } = createTab(createFakeAuthServer(), createMockLocks().locks);
    await session.bootstrap();
    expect(session.getSnapshot()).toMatchObject({ status: 'anonymous', endReason: null });
    expect(MockBroadcastChannel.sent).toEqual([]);
  });

  it('ignora permisos desconocidos de /auth/me', async () => {
    const server = createFakeAuthServer({ who: 'ventas' });
    server.openSession();
    const tab = createTab(server, createMockLocks().locks);
    tab.http.me.mockResolvedValueOnce({
      user: { ...USERS.ventas },
      permissions: ['crm:access', 'root:everything'],
    } as never);
    await tab.session.bootstrap();
    expect(tab.session.getSnapshot().permissions).toEqual(['crm:access']);
  });
});

describe('almacenamiento', () => {
  it('el token no queda en localStorage, sessionStorage ni cookies legibles', async () => {
    const { session } = await loggedInTab();
    await session.refresh();
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect(document.cookie).toBe('');
  });
});

describe('utilidades', () => {
  it('parseAuthMessage solo acepta mensajes conocidos', () => {
    expect(parseAuthMessage({ type: 'logout' })).toEqual({ type: 'logout' });
    expect(parseAuthMessage({ type: 'login', userId: 'u1' })).toEqual({
      type: 'login',
      userId: 'u1',
    });
    expect(parseAuthMessage({ type: 'login' })).toBeNull();
    expect(parseAuthMessage({ type: 'token', accessToken: 'x' })).toBeNull();
    expect(parseAuthMessage('logout')).toBeNull();
    expect(parseAuthMessage(null)).toBeNull();
  });

  it('jwtSubject lee el sub y tolera basura', () => {
    expect(jwtSubject(fakeJwt('abc'))).toBe('abc');
    expect(jwtSubject('no-es-jwt')).toBeNull();
    expect(jwtSubject('a.%%%.c')).toBeNull();
  });
});
