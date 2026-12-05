import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { ApiError } from '~/api/errors';

import {
  createFakeAuthServer,
  createMockLocks,
  createTab,
  MockBroadcastChannel,
} from '../../tests/authMocks';
import { renderAdmin } from '../../tests/renderAdmin';

beforeEach(() => MockBroadcastChannel.reset());

function anonymousTab() {
  const server = createFakeAuthServer({ latencyMs: 1 });
  return createTab(server, createMockLocks().locks);
}

async function fill(email: string, password: string) {
  const user = userEvent.setup();
  if (email) await user.type(screen.getByLabelText(/Correo/), email);
  if (password) await user.type(screen.getByLabelText(/Contraseña/), password);
  await user.click(screen.getByRole('button', { name: 'Entrar' }));
}

describe('login del panel', () => {
  it('valida en el cliente con mensajes en español', async () => {
    const { session, http } = anonymousTab();
    renderAdmin('/admin/login', session);
    await screen.findByRole('form', { name: 'Iniciar sesión' });
    await fill('', '');
    expect(await screen.findByText('El correo es obligatorio')).toBeInTheDocument();
    expect(screen.getByText('La contraseña es obligatoria')).toBeInTheDocument();
    expect(http.login).not.toHaveBeenCalled();
  });

  it('rechaza un correo con formato inválido', async () => {
    const { session } = anonymousTab();
    renderAdmin('/admin/login', session);
    await screen.findByRole('form', { name: 'Iniciar sesión' });
    await fill('no-es-correo', 'algo');
    expect(await screen.findByText('Correo inválido')).toBeInTheDocument();
  });

  it('credenciales inválidas: mensaje genérico (no revela si el correo existe)', async () => {
    const { session, http } = anonymousTab();
    http.login.mockRejectedValueOnce(
      new ApiError(401, 'INVALID_CREDENTIALS', 'Correo o contraseña incorrectos'),
    );
    renderAdmin('/admin/login', session);
    await screen.findByRole('form', { name: 'Iniciar sesión' });
    await fill('nadie@bioaqua.test', 'mala-contraseña');
    expect(await screen.findByText('Correo o contraseña incorrectos.')).toBeInTheDocument();
    expect(screen.getByLabelText(/Contraseña/)).toHaveValue('');
    expect(http.login).toHaveBeenCalledWith({
      email: 'nadie@bioaqua.test',
      password: 'mala-contraseña',
    });
  });

  it('429: pide esperar el tiempo indicado', async () => {
    const { session, http } = anonymousTab();
    http.login.mockRejectedValueOnce(
      new ApiError(429, 'RATE_LIMITED', 'Demasiadas', { retryAfterSeconds: 840 }),
    );
    renderAdmin('/admin/login', session);
    await screen.findByRole('form', { name: 'Iniciar sesión' });
    await fill('a@bioaqua.test', 'x');
    expect(
      await screen.findByText(
        'Demasiados intentos fallidos. Espera 14 minutos antes de volver a intentarlo.',
      ),
    ).toBeInTheDocument();
  });

  it('429 sin cabecera legible: "unos minutos"', async () => {
    const { session, http } = anonymousTab();
    http.login.mockRejectedValueOnce(new ApiError(429, 'RATE_LIMITED', 'Demasiadas'));
    renderAdmin('/admin/login', session);
    await screen.findByRole('form', { name: 'Iniciar sesión' });
    await fill('a@bioaqua.test', 'x');
    expect(await screen.findByText(/Espera unos minutos/)).toBeInTheDocument();
  });

  it('sin red: lo dice', async () => {
    const { session, http } = anonymousTab();
    http.login.mockRejectedValueOnce(ApiError.network());
    renderAdmin('/admin/login', session);
    await screen.findByRole('form', { name: 'Iniciar sesión' });
    await fill('a@bioaqua.test', 'x');
    expect(await screen.findByText(/No se pudo conectar con el servidor/)).toBeInTheDocument();
  });

  it('éxito: redirige a un next válido', async () => {
    const { session } = anonymousTab();
    const { router } = renderAdmin('/admin/login?next=%2Fadmin%2Fcatalogo', session);
    await screen.findByRole('form', { name: 'Iniciar sesión' });
    await fill('admin@bioaqua.test', 'una-contraseña');
    expect(await screen.findByRole('heading', { name: 'Catálogo' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/admin/catalogo');
  });

  it.each(['//evil.com', 'https://evil.com', '/\\evil.com'])(
    'éxito con next malicioso %j → /admin',
    async (next) => {
      const { session } = anonymousTab();
      const { router } = renderAdmin(
        `/admin/login?${new URLSearchParams({ next }).toString()}`,
        session,
      );
      await screen.findByRole('form', { name: 'Iniciar sesión' });
      await fill('admin@bioaqua.test', 'una-contraseña');
      await screen.findByRole('heading', { level: 1, name: /Ana/ });
      expect(router.state.location.pathname).toBe('/admin');
    },
  );

  it('con sesión ya abierta (cookie válida) salta el formulario', async () => {
    const server = createFakeAuthServer({ latencyMs: 1 });
    server.openSession();
    const { session } = createTab(server, createMockLocks().locks);
    const { router } = renderAdmin('/admin/login?next=/admin/blog', session);
    expect(await screen.findByRole('heading', { name: 'Blog' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/admin/blog');
  });
});
