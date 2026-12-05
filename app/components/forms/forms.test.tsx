import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '~/api/client';

import { ContactForm } from './ContactForm';
import { DistributorForm } from './DistributorForm';

vi.mock('~/api/client', () => ({ api: { POST: vi.fn() }, createApiClient: vi.fn() }));
vi.mock('~/config/env', () => ({
  env: { apiUrl: 'http://x', turnstileSiteKey: 'site-key', siteUrl: 'http://localhost:5173' },
}));

type Opts = {
  callback: (t: string) => void;
  'expired-callback': () => void;
  'error-callback': () => void;
  action: string;
  language: string;
  sitekey: string;
};
let opts: Opts;
const turnstile = { render: vi.fn(), reset: vi.fn(), remove: vi.fn() };

beforeEach(() => {
  vi.clearAllMocks();
  turnstile.render.mockImplementation((_el: unknown, o: Opts) => {
    opts = o;
    return 'w1';
  });
  window.turnstile = turnstile;
});

const post = () => vi.mocked(api.POST);
const ok = (message = 'Gracias, recibimos tu solicitud') =>
  ({ data: { message }, response: { status: 202 } }) as never;
const fail = (status: number, error: unknown) => ({ error, response: { status } }) as never;

async function ready() {
  await waitFor(() => expect(turnstile.render).toHaveBeenCalled());
  act(() => opts.callback('token-1'));
}

async function fillContact(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/Nombre completo/), 'Juan Pérez');
  await user.type(screen.getByLabelText(/Correo electrónico/), 'juan@example.com');
  await user.type(screen.getByLabelText(/Mensaje/), 'Hola, ¿dónde compro?');
  await user.click(screen.getByRole('checkbox'));
}

const renderContact = () =>
  render(
    <MemoryRouter>
      <ContactForm />
    </MemoryRouter>,
  );

describe('Turnstile', () => {
  it('renderiza el widget en español con la acción y lo elimina al desmontar', async () => {
    const { unmount } = renderContact();
    await waitFor(() => expect(turnstile.render).toHaveBeenCalled());
    expect(opts).toMatchObject({ sitekey: 'site-key', action: 'contact', language: 'es' });
    unmount();
    expect(turnstile.remove).toHaveBeenCalledWith('w1');
  });
});

describe('Honeypot', () => {
  it('existe, está oculto y vacío en ambos formularios', () => {
    const { container, unmount } = renderContact();
    const hp = container.querySelector<HTMLInputElement>('input[name="website"]')!;
    expect(hp).toHaveAttribute('tabindex', '-1');
    expect(hp).toHaveAttribute('autocomplete', 'off');
    expect(hp.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(hp.value).toBe('');
    unmount();
    const d = render(
      <MemoryRouter>
        <DistributorForm />
      </MemoryRouter>,
    );
    expect(d.container.querySelector<HTMLInputElement>('input[name="website"]')!.value).toBe('');
  });
});

describe('ContactForm', () => {
  it('muestra errores de validación sin llamar a la API', async () => {
    const user = userEvent.setup();
    renderContact();
    await ready();
    await user.click(screen.getByRole('button', { name: 'Enviar mensaje' }));
    expect(await screen.findByText('El nombre es obligatorio')).toBeInTheDocument();
    expect(screen.getByText('Debes aceptar el aviso de privacidad')).toBeInTheDocument();
    expect(post()).not.toHaveBeenCalled();
  });

  it('envía con token y honeypot vacío y muestra la confirmación con foco', async () => {
    post().mockResolvedValue(ok('Gracias, recibimos tu solicitud'));
    const user = userEvent.setup();
    renderContact();
    await ready();
    await fillContact(user);
    await user.click(screen.getByRole('button', { name: 'Enviar mensaje' }));
    const status = await screen.findByRole('status');
    expect(status).toHaveTextContent('Mensaje recibido');
    expect(status).toHaveFocus();
    expect(post()).toHaveBeenCalledWith('/api/v1/leads/contact', {
      body: expect.objectContaining({
        fullName: 'Juan Pérez',
        email: 'juan@example.com',
        acceptsPrivacy: true,
        turnstileToken: 'token-1',
        website: '',
      }),
    });
    await user.click(screen.getByRole('button', { name: 'Enviar otro' }));
    expect(screen.getByLabelText(/Nombre completo/)).toHaveValue('');
  });

  it('mapea el 400 con details a errores de campo y resetea Turnstile', async () => {
    post().mockResolvedValue(
      fail(400, {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Datos inválidos',
          details: [{ in: 'body', path: 'email', message: 'Correo inválido' }],
        },
      }),
    );
    const user = userEvent.setup();
    renderContact();
    await ready();
    await fillContact(user);
    await user.click(screen.getByRole('button', { name: 'Enviar mensaje' }));
    expect(await screen.findByText('Correo inválido')).toBeInTheDocument();
    expect(screen.getByLabelText(/Correo electrónico/)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/Correo electrónico/)).toHaveFocus();
    expect(screen.getByText(/Revisa los campos marcados/)).toBeInTheDocument();
    expect(turnstile.reset).toHaveBeenCalled();
  });

  it('429 muestra mensaje de demasiados intentos', async () => {
    post().mockResolvedValue(
      fail(429, { error: { code: 'RATE_LIMITED', message: 'Demasiadas solicitudes.' } }),
    );
    const user = userEvent.setup();
    renderContact();
    await ready();
    await fillContact(user);
    await user.click(screen.getByRole('button', { name: 'Enviar mensaje' }));
    expect(await screen.findByText(/Demasiados intentos/)).toBeInTheDocument();
  });

  it('Turnstile inválido muestra mensaje y resetea el widget', async () => {
    post().mockResolvedValue(
      fail(400, { error: { code: 'CAPTCHA_INVALID', message: 'No pudimos verificar' } }),
    );
    const user = userEvent.setup();
    renderContact();
    await ready();
    await fillContact(user);
    await user.click(screen.getByRole('button', { name: 'Enviar mensaje' }));
    expect(await screen.findByText(/Completa la verificación de nuevo/)).toBeInTheDocument();
    expect(turnstile.reset).toHaveBeenCalledWith('w1');
  });

  it('error de red muestra mensaje genérico', async () => {
    post().mockRejectedValue(new TypeError('fetch failed'));
    const user = userEvent.setup();
    renderContact();
    await ready();
    await fillContact(user);
    await user.click(screen.getByRole('button', { name: 'Enviar mensaje' }));
    expect(await screen.findByText(/Revisa tu conexión/)).toBeInTheDocument();
    expect(turnstile.reset).toHaveBeenCalled();
  });

  it('sin token de Turnstile pide completar la verificación', async () => {
    const user = userEvent.setup();
    renderContact();
    await waitFor(() => expect(turnstile.render).toHaveBeenCalled());
    await fillContact(user);
    await user.click(screen.getByRole('button', { name: 'Enviar mensaje' }));
    expect(await screen.findByText(/Completa la verificación anti-spam/)).toBeInTheDocument();
    expect(post()).not.toHaveBeenCalled();
  });
});

describe('DistributorForm', () => {
  it('envía los campos al endpoint de distribuidores', async () => {
    post().mockResolvedValue(ok());
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <DistributorForm />
      </MemoryRouter>,
    );
    await ready();
    await user.type(screen.getByLabelText(/Nombre completo/), 'María López');
    await user.type(screen.getByLabelText(/Correo electrónico/), 'maria@example.com');
    await user.type(screen.getByLabelText(/Teléfono/), '5555 1234');
    await user.selectOptions(screen.getByLabelText(/Departamento/), 'Guatemala');
    await user.type(screen.getByLabelText(/Municipio/), 'Mixco');
    await user.type(screen.getByLabelText(/Tipo de negocio/), 'Farmacia');
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Enviar solicitud' }));
    expect(await screen.findByText('¡Gracias por tu interés!')).toBeInTheDocument();
    expect(post()).toHaveBeenCalledWith('/api/v1/leads/distributor', {
      body: expect.objectContaining({
        phone: '5555 1234',
        department: 'Guatemala',
        municipality: 'Mixco',
        businessType: 'Farmacia',
        turnstileToken: 'token-1',
        website: '',
      }),
    });
  });
});
