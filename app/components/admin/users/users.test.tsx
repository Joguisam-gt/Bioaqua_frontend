import { configure, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fail, listOf, ok } from '../../../../tests/apiMock';
import {
  createFakeAuthServer,
  createMockLocks,
  createTab,
  MockBroadcastChannel,
  type Who,
} from '../../../../tests/authMocks';
import { renderAdmin } from '../../../../tests/renderAdmin';

const api = vi.hoisted(() => ({
  GET: vi.fn(),
  POST: vi.fn(),
  PATCH: vi.fn(),
  DELETE: vi.fn(),
}));
vi.mock('~/api/client', () => ({ api }));

const ME = 'u-admin'; // id de «Ana Admin» en tests/authMocks
const U2 = '22222222-2222-4222-8222-222222222222';

const row = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  email: `${id.slice(0, 4)}@bioaqua.test`,
  fullName: `Usuario ${id.slice(0, 2)}`,
  role: 'VENTAS',
  isActive: true,
  lastLoginAt: null,
  createdAt: '2026-12-01T10:00:00Z',
  updatedAt: '2026-12-01T10:00:00Z',
  ...over,
});

const USERS = [
  row(ME, { fullName: 'Ana Admin', email: 'admin@bioaqua.test', role: 'ADMIN' }),
  row(U2, { fullName: 'Víctor Ventas', email: 'ven@bioaqua.test' }),
];

function routeGet(users: unknown[] = USERS) {
  api.GET.mockImplementation(async () => ok(listOf(users)));
}

async function openAs(who: Who, url = '/admin/usuarios') {
  const server = createFakeAuthServer({ who, latencyMs: 1 });
  server.openSession();
  const tab = createTab(server, createMockLocks().locks);
  return renderAdmin(url, tab.session);
}

const rowOf = (name: string) => screen.getByRole('row', { name: new RegExp(name) });

configure({ asyncUtilTimeout: 4000 });

beforeEach(() => {
  MockBroadcastChannel.reset();
  for (const fn of Object.values(api)) fn.mockReset();
});

describe('permisos', () => {
  it('MERCADEO y VENTAS ven el 403 y no se pide nada a la API', async () => {
    for (const who of ['mercadeo', 'ventas'] as const) {
      routeGet();
      const view = await openAs(who);
      expect(await screen.findByText('Error 403')).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Usuarios' })).not.toBeInTheDocument();
      view.unmount();
    }
    expect(api.GET).not.toHaveBeenCalled();
  });

  it('ADMIN ve el listado con rol, estado y último acceso', async () => {
    routeGet();
    await openAs('admin');
    expect(await screen.findByRole('heading', { name: 'Usuarios' })).toBeInTheDocument();
    const victor = await screen.findByRole('row', { name: /Víctor Ventas/ });
    expect(within(victor).getByText('Ventas')).toBeInTheDocument();
    expect(within(victor).getByText('Activo')).toBeInTheDocument();
    expect(within(victor).getByText('Nunca')).toBeInTheDocument();
  });
});

describe('filtros en la URL', () => {
  it('?rol=&estado= viajan a la API y cambiar el filtro actualiza la URL', async () => {
    routeGet();
    const user = userEvent.setup();
    const { router } = await openAs('admin', '/admin/usuarios?rol=VENTAS&estado=suspendido&pagina=2');
    await screen.findByRole('row', { name: /Víctor Ventas/ });
    expect(api.GET).toHaveBeenCalledWith('/api/v1/users', {
      params: { query: { role: 'VENTAS', status: 'suspended', page: 2, limit: 20 } },
    });
    await user.selectOptions(screen.getByLabelText('Estado'), 'active');
    await waitFor(() => expect(router.state.location.search).toBe('?rol=VENTAS&estado=activo'));
  });
});

describe('cuenta propia', () => {
  it('deshabilita rol, suspender y contraseña en la fila del ADMIN actual, con enlace a «Mi cuenta»', async () => {
    routeGet();
    await openAs('admin');
    await screen.findByRole('row', { name: /Víctor Ventas/ });
    const mine = rowOf('Ana Admin');
    expect(within(mine).getByRole('button', { name: /Cambiar rol/ })).toBeDisabled();
    expect(within(mine).getByRole('button', { name: /Suspender/ })).toBeDisabled();
    expect(within(mine).getByRole('button', { name: /Restablecer contraseña/ })).toBeDisabled();
    expect(within(mine).getByRole('button', { name: /Renombrar/ })).toBeEnabled();
    expect(within(mine).getByRole('link', { name: 'Mi cuenta' })).toHaveAttribute(
      'href',
      '/admin/cuenta',
    );
    const other = rowOf('Víctor Ventas');
    expect(within(other).getByRole('button', { name: /Cambiar rol/ })).toBeEnabled();
    expect(within(other).getByRole('button', { name: /Suspender/ })).toBeEnabled();
    expect(within(other).queryByRole('link', { name: 'Mi cuenta' })).not.toBeInTheDocument();
  });
});

describe('alta de usuario', () => {
  const fill = async (user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement) => {
    await user.type(within(dialog).getByLabelText(/Nombre completo/), ' Marta Mercadeo ');
    await user.type(within(dialog).getByLabelText(/Correo/), 'Marta@Bioaqua.test');
    await user.selectOptions(within(dialog).getByLabelText(/^Rol/), 'MERCADEO');
    await user.type(within(dialog).getByLabelText(/Contraseña inicial/), 'clave-segura-123');
  };

  it('valida en el cliente (nombre, correo, 72 bytes) sin llamar a la API', async () => {
    routeGet();
    const user = userEvent.setup();
    await openAs('admin');
    await user.click(await screen.findByRole('button', { name: 'Nuevo usuario' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Nuevo usuario' });
    await user.click(within(dialog).getByRole('button', { name: 'Crear usuario' }));
    expect(await within(dialog).findByText('El nombre debe tener al menos 2 caracteres')).toBeInTheDocument();
    expect(within(dialog).getByText('Correo inválido')).toBeInTheDocument();
    expect(
      within(dialog).getByText('La contraseña debe tener al menos 12 caracteres'),
    ).toBeInTheDocument();

    // 37 × «ñ» = 74 bytes: pasa los 12 caracteres pero excede los 72 bytes.
    await user.type(within(dialog).getByLabelText(/Contraseña inicial/), 'ñ'.repeat(37));
    await user.click(within(dialog).getByRole('button', { name: 'Crear usuario' }));
    expect(
      await within(dialog).findByText('La contraseña no puede superar 72 bytes'),
    ).toBeInTheDocument();
    expect(api.POST).not.toHaveBeenCalled();
  });

  it('envía el cuerpo normalizado, cierra, avisa y vuelve a pedir el listado', async () => {
    routeGet();
    api.POST.mockResolvedValue(ok({ data: row('33333333-3333-4333-8333-333333333333') }, 201));
    const user = userEvent.setup();
    await openAs('admin');
    await user.click(await screen.findByRole('button', { name: 'Nuevo usuario' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Nuevo usuario' });
    await fill(user, dialog);
    const before = api.GET.mock.calls.length;
    await user.click(within(dialog).getByRole('button', { name: 'Crear usuario' }));
    await waitFor(() =>
      expect(api.POST).toHaveBeenCalledWith('/api/v1/users', {
        body: {
          fullName: 'Marta Mercadeo',
          email: 'marta@bioaqua.test',
          role: 'MERCADEO',
          password: 'clave-segura-123',
        },
      }),
    );
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(await screen.findByText('Usuario creado.')).toBeInTheDocument();
    await waitFor(() => expect(api.GET.mock.calls.length).toBeGreaterThan(before));
  });

  it('correo duplicado (409 DUPLICATE_RESOURCE) se muestra en el campo correo y el diálogo sigue abierto', async () => {
    routeGet();
    api.POST.mockResolvedValue(fail(409, 'DUPLICATE_RESOURCE', 'Ya existe un usuario con ese correo'));
    const user = userEvent.setup();
    await openAs('admin');
    await user.click(await screen.findByRole('button', { name: 'Nuevo usuario' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Nuevo usuario' });
    await fill(user, dialog);
    await user.click(within(dialog).getByRole('button', { name: 'Crear usuario' }));
    const message = await within(dialog).findAllByText('Ya existe un usuario con ese correo.');
    expect(message.length).toBeGreaterThan(0);
    expect(within(dialog).getByLabelText(/Correo/)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alertdialog', { name: 'Nuevo usuario' })).toBeInTheDocument();
  });
});

describe('acciones sobre otro usuario', () => {
  it('renombrar envía PATCH /users/{id}', async () => {
    routeGet();
    api.PATCH.mockResolvedValue(ok({ data: row(U2, { fullName: 'Víctor V.' }) }));
    const user = userEvent.setup();
    await openAs('admin');
    await screen.findByRole('row', { name: /Víctor Ventas/ });
    await user.click(within(rowOf('Víctor Ventas')).getByRole('button', { name: /Renombrar/ }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Cambiar nombre' });
    const input = within(dialog).getByLabelText(/Nombre completo/);
    await user.clear(input);
    await user.type(input, 'Víctor V.');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    await waitFor(() =>
      expect(api.PATCH).toHaveBeenCalledWith('/api/v1/users/{id}', {
        params: { path: { id: U2 } },
        body: { fullName: 'Víctor V.' },
      }),
    );
  });

  it('cambiar rol envía PATCH /users/{id}/role', async () => {
    routeGet();
    api.PATCH.mockResolvedValue(ok({ data: row(U2, { role: 'MERCADEO' }) }));
    const user = userEvent.setup();
    await openAs('admin');
    await screen.findByRole('row', { name: /Víctor Ventas/ });
    await user.click(within(rowOf('Víctor Ventas')).getByRole('button', { name: /Cambiar rol/ }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Cambiar rol' });
    await user.selectOptions(within(dialog).getByLabelText(/^Rol/), 'MERCADEO');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar rol' }));
    await waitFor(() =>
      expect(api.PATCH).toHaveBeenCalledWith('/api/v1/users/{id}/role', {
        params: { path: { id: U2 } },
        body: { role: 'MERCADEO' },
      }),
    );
  });

  it('suspender pide confirmación, avisa del cierre de sesiones y envía isActive=false', async () => {
    routeGet();
    api.PATCH.mockResolvedValue(ok({ data: row(U2, { isActive: false }) }));
    const user = userEvent.setup();
    await openAs('admin');
    await screen.findByRole('row', { name: /Víctor Ventas/ });
    await user.click(within(rowOf('Víctor Ventas')).getByRole('button', { name: /Suspender/ }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Suspender usuario' });
    expect(within(dialog).getByText(/cierra todas las sesiones/)).toBeInTheDocument();
    expect(api.PATCH).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Suspender' }));
    await waitFor(() =>
      expect(api.PATCH).toHaveBeenCalledWith('/api/v1/users/{id}/status', {
        params: { path: { id: U2 } },
        body: { isActive: false },
      }),
    );
  });

  it('un suspendido ofrece «Reactivar» (isActive=true)', async () => {
    routeGet([USERS[0], row(U2, { fullName: 'Víctor Ventas', isActive: false })]);
    api.PATCH.mockResolvedValue(ok({ data: row(U2) }));
    const user = userEvent.setup();
    await openAs('admin');
    await screen.findByRole('row', { name: /Víctor Ventas/ });
    expect(within(rowOf('Víctor Ventas')).getByText('Suspendido')).toBeInTheDocument();
    await user.click(within(rowOf('Víctor Ventas')).getByRole('button', { name: /Reactivar/ }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Reactivar usuario' });
    await user.click(within(dialog).getByRole('button', { name: 'Reactivar' }));
    await waitFor(() =>
      expect(api.PATCH).toHaveBeenCalledWith('/api/v1/users/{id}/status', {
        params: { path: { id: U2 } },
        body: { isActive: true },
      }),
    );
  });

  it('LAST_ACTIVE_ADMIN al suspender se explica en un aviso de error', async () => {
    routeGet();
    api.PATCH.mockResolvedValue(fail(409, 'LAST_ACTIVE_ADMIN', 'Debe quedar al menos un ADMIN activo'));
    const user = userEvent.setup();
    await openAs('admin');
    await screen.findByRole('row', { name: /Víctor Ventas/ });
    await user.click(within(rowOf('Víctor Ventas')).getByRole('button', { name: /Suspender/ }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Suspender usuario' });
    await user.click(within(dialog).getByRole('button', { name: 'Suspender' }));
    expect(await screen.findByText(/al menos un administrador activo/)).toBeInTheDocument();
  });

  it('restablecer contraseña: avisa del cierre de sesiones, exige confirmación y envía POST /users/{id}/password', async () => {
    routeGet();
    api.POST.mockResolvedValue(ok(undefined, 204));
    const user = userEvent.setup();
    await openAs('admin');
    await screen.findByRole('row', { name: /Víctor Ventas/ });
    await user.click(
      within(rowOf('Víctor Ventas')).getByRole('button', { name: /Restablecer contraseña/ }),
    );
    const dialog = await screen.findByRole('alertdialog', { name: 'Restablecer contraseña' });
    expect(within(dialog).getByText(/cierra todas las sesiones/)).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText(/^Contraseña nueva/), 'otra-clave-larga-9');
    await user.type(within(dialog).getByLabelText(/^Repite/), 'distinta');
    await user.click(within(dialog).getByRole('button', { name: 'Restablecer contraseña' }));
    expect(await within(dialog).findByText('Las contraseñas no coinciden')).toBeInTheDocument();
    expect(api.POST).not.toHaveBeenCalled();

    const repeat = within(dialog).getByLabelText(/^Repite/);
    await user.clear(repeat);
    await user.type(repeat, 'otra-clave-larga-9');
    await user.click(within(dialog).getByRole('button', { name: 'Restablecer contraseña' }));
    await waitFor(() =>
      expect(api.POST).toHaveBeenCalledWith('/api/v1/users/{id}/password', {
        params: { path: { id: U2 } },
        body: { newPassword: 'otra-clave-larga-9' },
      }),
    );
    expect(await screen.findByText(/Sus sesiones se cerraron/)).toBeInTheDocument();
  });
});
