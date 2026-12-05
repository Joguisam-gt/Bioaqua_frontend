import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import {
  createFakeAuthServer,
  createMockLocks,
  createTab,
  MockBroadcastChannel,
  type Who,
} from '../../tests/authMocks';
import { renderAdmin } from '../../tests/renderAdmin';

beforeEach(() => MockBroadcastChannel.reset());

function tabFor(who: Who | null) {
  const server = createFakeAuthServer({ who: who ?? 'admin', latencyMs: 1 });
  if (who) server.openSession();
  return { ...createTab(server, createMockLocks().locks), server };
}

const navLinks = () =>
  within(screen.getByRole('navigation', { name: 'Panel' }))
    .getAllByRole('link')
    .map((a) => a.textContent);

describe('guarda de /admin', () => {
  it('mientras verifica la sesión muestra carga (sin parpadeo del login)', () => {
    const { session, http } = tabFor('admin');
    http.refresh.mockImplementation(() => new Promise(() => {}));
    renderAdmin('/admin', session);
    expect(screen.getByRole('status')).toHaveTextContent('Verificando tu sesión');
    expect(screen.queryByRole('form', { name: 'Iniciar sesión' })).not.toBeInTheDocument();
  });

  it('sin sesión redirige al login con next = ruta pedida', async () => {
    const { session } = tabFor(null);
    const { router } = renderAdmin('/admin/catalogo?q=crema', session);
    expect(await screen.findByRole('form', { name: 'Iniciar sesión' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/admin/login');
    expect(new URLSearchParams(router.state.location.search).get('next')).toBe(
      '/admin/catalogo?q=crema',
    );
  });

  it('con sesión de ADMIN muestra todas las secciones y el saludo', async () => {
    const { session } = tabFor('admin');
    renderAdmin('/admin', session);
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(', Ana');
    expect(navLinks()).toEqual([
      'Inicio',
      'Dashboard CRM',
      'Embudo',
      'Leads',
      'Catálogo',
      'Blog',
      'Distribuidores',
      'Usuarios',
      'Diseño',
      'Mi cuenta',
    ]);
  });

  it('MERCADEO ve catálogo, blog y directorio, pero no CRM ni usuarios', async () => {
    const { session } = tabFor('mercadeo');
    renderAdmin('/admin', session);
    await screen.findByRole('heading', { level: 1 });
    expect(navLinks()).toEqual([
      'Inicio',
      'Catálogo',
      'Blog',
      'Distribuidores',
      'Diseño',
      'Mi cuenta',
    ]);
  });

  it('VENTAS solo ve el CRM', async () => {
    const { session } = tabFor('ventas');
    renderAdmin('/admin', session);
    await screen.findByRole('heading', { level: 1 });
    expect(navLinks()).toEqual(['Inicio', 'Dashboard CRM', 'Embudo', 'Leads', 'Diseño', 'Mi cuenta']);
  });

  it('RequirePermission: VENTAS en /admin/catalogo ve el 403 en español', async () => {
    const { session } = tabFor('ventas');
    renderAdmin('/admin/catalogo', session);
    expect(
      await screen.findByRole('heading', { name: 'No tienes acceso a esta sección' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Catálogo' })).not.toBeInTheDocument();
  });

  it('RequirePermission: MERCADEO en /admin/usuarios ve el 403; ADMIN ve la sección', async () => {
    const merc = tabFor('mercadeo');
    const view = renderAdmin('/admin/usuarios', merc.session);
    expect(await screen.findByText('Error 403')).toBeInTheDocument();
    view.unmount();

    const admin = tabFor('admin');
    renderAdmin('/admin/usuarios', admin.session);
    expect(await screen.findByRole('heading', { name: 'Usuarios' })).toBeInTheDocument();
  });

  it('/admin/design queda dentro del layout protegido', async () => {
    const { session } = tabFor(null);
    const { router } = renderAdmin('/admin/design', session);
    await screen.findByRole('form', { name: 'Iniciar sesión' });
    expect(router.state.location.pathname).toBe('/admin/login');
  });

  it('cerrar sesión: vacía la caché, avisa a otras pestañas y vuelve al login sin next', async () => {
    const user = userEvent.setup();
    const { session, http } = tabFor('admin');
    const { router, queryClient } = renderAdmin('/admin/catalogo', session);
    await screen.findByRole('heading', { name: 'Catálogo' });
    queryClient.setQueryData(['crm', 'leads'], [{ id: 1 }]);

    await user.click(screen.getAllByRole('button', { name: 'Cerrar sesión' })[0]!);

    expect(await screen.findByText('Cerraste sesión.')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/admin/login');
    expect(router.state.location.search).toBe('');
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
    expect(MockBroadcastChannel.sent).toContainEqual({ type: 'logout' });
    await waitFor(() => expect(http.logout).toHaveBeenCalledTimes(1));
  });

  it('sesión expirada: vuelve al login conservando la ruta y lo explica', async () => {
    const { session } = tabFor('admin');
    const { router } = renderAdmin('/admin/blog', session);
    await screen.findByRole('heading', { name: 'Blog' });
    session.expire();
    expect(
      await screen.findByText('Tu sesión expiró. Inicia sesión de nuevo para continuar.'),
    ).toBeInTheDocument();
    expect(new URLSearchParams(router.state.location.search).get('next')).toBe('/admin/blog');
  });
});
