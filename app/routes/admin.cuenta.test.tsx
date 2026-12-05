import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { changeOwnPassword } from '~/api/account';
import { ApiError } from '~/api/errors';

import {
  createFakeAuthServer,
  createMockLocks,
  createTab,
  MockBroadcastChannel,
} from '../../tests/authMocks';
import { renderAdmin } from '../../tests/renderAdmin';

vi.mock('~/api/account', () => ({ changeOwnPassword: vi.fn() }));

beforeEach(() => {
  MockBroadcastChannel.reset();
  vi.mocked(changeOwnPassword).mockReset();
});

async function openAccount() {
  const server = createFakeAuthServer({ who: 'ventas', latencyMs: 1 });
  server.openSession();
  const tab = createTab(server, createMockLocks().locks);
  const view = renderAdmin('/admin/cuenta', tab.session);
  await screen.findByRole('form', { name: 'Cambiar contraseña' });
  return { ...tab, ...view };
}

async function submit(current: string, next: string, confirm: string) {
  const user = userEvent.setup();
  if (current) await user.type(screen.getByLabelText(/Contraseña actual/), current);
  if (next) await user.type(screen.getByLabelText(/^Contraseña nueva/), next);
  if (confirm) await user.type(screen.getByLabelText(/Repite la contraseña nueva/), confirm);
  await user.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
}

describe('cambio de la propia contraseña', () => {
  it('aplica la política del backend (mínimo 12) y la confirmación', async () => {
    await openAccount();
    await submit('actual', 'corta', 'otra');
    expect(
      await screen.findByText('La contraseña debe tener al menos 12 caracteres'),
    ).toBeInTheDocument();
    expect(changeOwnPassword).not.toHaveBeenCalled();
  });

  it('rechaza más de 72 bytes UTF-8 aunque tenga menos de 72 caracteres', async () => {
    await openAccount();
    const long = 'ñ'.repeat(40); // 40 caracteres, 80 bytes
    await submit('actual', long, long);
    expect(await screen.findByText('La contraseña no puede superar 72 bytes')).toBeInTheDocument();
  });

  it('exige que coincidan y que sea distinta de la actual', async () => {
    await openAccount();
    await submit('misma-contraseña-1', 'misma-contraseña-1', 'misma-contraseña-1');
    expect(
      await screen.findByText('La contraseña nueva debe ser distinta de la actual'),
    ).toBeInTheDocument();
  });

  it('las contraseñas no coinciden', async () => {
    await openAccount();
    await submit('actual', 'nueva-contraseña-1', 'nueva-contraseña-2');
    expect(await screen.findByText('Las contraseñas no coinciden')).toBeInTheDocument();
  });

  it('contraseña actual incorrecta: error en el campo, la sesión sigue', async () => {
    vi.mocked(changeOwnPassword).mockRejectedValueOnce(
      new ApiError(401, 'INVALID_CREDENTIALS', 'La contraseña actual es incorrecta'),
    );
    const { session } = await openAccount();
    await submit('mala', 'nueva-contraseña-1', 'nueva-contraseña-1');
    expect(await screen.findAllByText('La contraseña actual es incorrecta.')).not.toHaveLength(0);
    expect(session.getSnapshot().status).toBe('authenticated');
  });

  it('204: cierra todas las sesiones, avisa y vuelve al login explicándolo', async () => {
    vi.mocked(changeOwnPassword).mockResolvedValueOnce(undefined);
    const { session, router, http } = await openAccount();
    await submit('actual-123', 'nueva-contraseña-1', 'nueva-contraseña-1');

    expect(changeOwnPassword).toHaveBeenCalledWith({
      currentPassword: 'actual-123',
      newPassword: 'nueva-contraseña-1',
    });
    expect(await screen.findByText(/Tu contraseña se cambió/)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/admin/login');
    expect(router.state.location.search).toBe('');
    expect(session.getAccessToken()).toBeNull();
    expect(MockBroadcastChannel.sent).toContainEqual({ type: 'logout' });
    // El backend ya revocó todo y limpió la cookie: no hace falta POST /auth/logout.
    expect(http.logout).not.toHaveBeenCalled();
  });
});
