import { configure, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fail, listOf, ok } from '../../../tests/apiMock';
import {
  createFakeAuthServer,
  createMockLocks,
  createTab,
  MockBroadcastChannel,
  type Who,
} from '../../../tests/authMocks';
import { renderAdmin } from '../../../tests/renderAdmin';

const api = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn(), PATCH: vi.fn() }));
vi.mock('~/api/client', () => ({ api }));

const UUID_A = '11111111-1111-4111-8111-111111111111';
const UUID_B = '22222222-2222-4222-8222-222222222222';
const UUID_C = '33333333-3333-4333-8333-333333333333';

const product = (id: string, name: string, isAvailable = false) => ({
  id,
  lineId: UUID_C,
  line: { name: 'Hidratación', slug: 'hidratacion', isActive: true },
  sku: `SKU-${name}`,
  name,
  slug: name.toLowerCase(),
  needs: [],
  images: [],
  isAvailable,
});

const PRODUCTS = [
  product(UUID_A, 'Crema'),
  product(UUID_B, 'Sérum'),
  product(UUID_C, 'Loción', true),
];

const POST = {
  id: UUID_A,
  slug: 'mi-articulo',
  title: 'Mi artículo',
  excerpt: null,
  coverImageUrl: null,
  coverImageKey: null,
  tags: ['piel'],
  readingMinutes: 1,
  publishedAt: null,
  status: 'BORRADOR' as 'BORRADOR' | 'PUBLICADO',
  content: '<p>Hola mundo</p>',
  productIds: [],
  products: [],
};

const DISTRIBUTOR = {
  id: UUID_A,
  businessName: 'Farmacia Sin Contacto',
  department: 'Guatemala',
  municipality: 'Mixco',
  address: null,
  phone: null,
  whatsapp: null,
  isVisible: false,
  leadId: null,
  reviewedAt: null,
};

function routeGet(handlers: Record<string, unknown>) {
  api.GET.mockImplementation(async (path: string) => {
    if (path in handlers) return handlers[path];
    return ok({ data: [] });
  });
}

async function openAs(who: Who, url: string) {
  const server = createFakeAuthServer({ who, latencyMs: 1 });
  server.openSession();
  const tab = createTab(server, createMockLocks().locks);
  return renderAdmin(url, tab.session);
}

// Las pantallas arrancan sesión + consulta + editor Tiptap: en CI lento 1 s se queda corto.
configure({ asyncUtilTimeout: 4000 });

beforeEach(() => {
  MockBroadcastChannel.reset();
  api.GET.mockReset();
  api.POST.mockReset();
  api.PATCH.mockReset();
});

describe('disponibilidad mensual', () => {
  const handlers = () => ({
    '/api/v1/catalog/admin/products': ok(listOf(PRODUCTS)),
    '/api/v1/catalog/admin/lines': ok({ data: [] }),
  });

  it('edición masiva: selección múltiple → confirmación → PATCH con todos los ids', async () => {
    routeGet(handlers());
    api.PATCH.mockResolvedValue(ok({ data: { updated: 2 } }));
    const user = userEvent.setup();
    await openAs('mercadeo', '/admin/catalogo');

    await user.click(await screen.findByRole('checkbox', { name: 'Seleccionar Crema' }));
    await user.click(screen.getByRole('checkbox', { name: 'Seleccionar Sérum' }));
    expect(screen.getByText('2 productos seleccionados')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Marcar disponibles' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Cambiar la disponibilidad' });
    expect(dialog).toHaveTextContent('Se marcarán 2 producto(s) como disponibles');
    // Nada se envía hasta confirmar.
    expect(api.PATCH).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole('button', { name: 'Marcar disponibles' }));
    await waitFor(() => expect(api.PATCH).toHaveBeenCalledTimes(1));
    expect(api.PATCH).toHaveBeenCalledWith('/api/v1/catalog/admin/products/availability', {
      body: {
        items: [
          { id: UUID_A, isAvailable: true },
          { id: UUID_B, isAvailable: true },
        ],
      },
    });
    expect(await screen.findByText('2 producto(s) marcados como disponibles.')).toBeInTheDocument();
    // La selección se limpia al terminar.
    await waitFor(() => expect(screen.queryByText(/seleccionados/)).not.toBeInTheDocument());
  });

  it('cancelar la confirmación no cambia nada', async () => {
    routeGet(handlers());
    const user = userEvent.setup();
    await openAs('mercadeo', '/admin/catalogo');
    await user.click(await screen.findByRole('checkbox', { name: 'Seleccionar Crema' }));
    await user.click(screen.getByRole('button', { name: 'Marcar no disponibles' }));
    await user.click(await screen.findByRole('button', { name: 'Cancelar' }));
    expect(api.PATCH).not.toHaveBeenCalled();
  });

  it('conmutador individual: PATCH de un solo producto', async () => {
    routeGet(handlers());
    api.PATCH.mockResolvedValue(ok({ data: { ...PRODUCTS[0], isAvailable: true } }));
    const user = userEvent.setup();
    await openAs('mercadeo', '/admin/catalogo');
    const toggle = await screen.findByRole('switch', { name: 'Disponible este mes: Crema' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    await user.click(toggle);
    await waitFor(() =>
      expect(api.PATCH).toHaveBeenCalledWith(`/api/v1/catalog/admin/products/{id}/availability`, {
        params: { path: { id: UUID_A } },
        body: { isAvailable: true },
      }),
    );
  });

  it('un error del cambio masivo se muestra en una región de alerta', async () => {
    routeGet(handlers());
    api.PATCH.mockResolvedValue(fail(404, 'NOT_FOUND', 'Algunos productos no existen'));
    const user = userEvent.setup();
    await openAs('mercadeo', '/admin/catalogo');
    await user.click(await screen.findByRole('checkbox', { name: 'Seleccionar Crema' }));
    await user.click(screen.getByRole('button', { name: 'Marcar disponibles' }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Marcar disponibles' }));
    expect(
      await screen.findByText('No encontramos el registro. Puede que ya no exista.'),
    ).toBeInTheDocument();
  });
});

describe('estado de un artículo', () => {
  const open = async () => {
    routeGet({ '/api/v1/blog/admin/{id}': ok({ data: POST }) });
    return openAs('mercadeo', `/admin/blog/${UUID_A}`);
  };

  it('BORRADOR → PUBLICADO pide confirmación y envía el estado', async () => {
    api.PATCH.mockResolvedValue(ok({ data: { ...POST, status: 'PUBLICADO' } }));
    const user = userEvent.setup();
    await open();
    await user.click(await screen.findByRole('button', { name: 'Publicar' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Publicar el artículo' });
    expect(api.PATCH).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Publicar' }));
    await waitFor(() =>
      expect(api.PATCH).toHaveBeenCalledWith('/api/v1/blog/admin/{id}/status', {
        params: { path: { id: UUID_A } },
        body: { status: 'PUBLICADO' },
      }),
    );
    expect(await screen.findByText('Artículo publicado.')).toBeInTheDocument();
  });

  it('PUBLICADO → BORRADOR bloquea el slug y vuelve a borrador', async () => {
    routeGet({ '/api/v1/blog/admin/{id}': ok({ data: { ...POST, status: 'PUBLICADO' } }) });
    api.PATCH.mockResolvedValue(ok({ data: POST }));
    const user = userEvent.setup();
    await openAs('mercadeo', `/admin/blog/${UUID_A}`);
    expect(await screen.findByLabelText('Slug')).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Volver a borrador' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Volver a borrador' });
    await user.click(within(dialog).getByRole('button', { name: 'Volver a borrador' }));
    await waitFor(() =>
      expect(api.PATCH).toHaveBeenCalledWith(
        '/api/v1/blog/admin/{id}/status',
        expect.objectContaining({ body: { status: 'BORRADOR' } }),
      ),
    );
  });

  it('la barra del editor usa botones con nombre y aria-pressed', async () => {
    await open();
    const toolbar = await screen.findByRole('toolbar', { name: 'Formato del texto' });
    for (const name of ['Negrita', 'Cursiva', 'Título 2', 'Lista con viñetas', 'Enlace']) {
      expect(within(toolbar).getByRole('button', { name })).toHaveAttribute('aria-pressed');
    }
    expect(within(toolbar).getByRole('button', { name: 'Deshacer' })).not.toHaveAttribute(
      'aria-pressed',
    );
  });

  it('avisa de cambios sin guardar al salir (useBlocker)', async () => {
    const user = userEvent.setup();
    const { router } = await open();
    const title = await screen.findByRole('textbox', { name: /^Título/ });
    await user.type(title, ' editado');
    void router.navigate('/admin/blog');
    const dialog = await screen.findByRole('alertdialog', { name: 'Hay cambios sin guardar' });
    // Quedarse: la navegación se cancela.
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(router.state.location.pathname).toBe(`/admin/blog/${UUID_A}`);
    // Salir sin guardar: navega.
    void router.navigate('/admin/blog');
    const again = await screen.findByRole('alertdialog', { name: 'Hay cambios sin guardar' });
    await user.click(within(again).getByRole('button', { name: 'Salir sin guardar' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/blog'));
  });
});

describe('visibilidad de un distribuidor', () => {
  it('publicar sin teléfono ni WhatsApp: el 422 se explica en español', async () => {
    routeGet({
      '/api/v1/distributors/admin': ok(listOf([DISTRIBUTOR])),
    });
    api.PATCH.mockResolvedValue(
      fail(
        422,
        'DISTRIBUTOR_INCOMPLETE',
        'Para publicar la ficha se necesita al menos un teléfono o WhatsApp',
      ),
    );
    const user = userEvent.setup();
    await openAs('mercadeo', '/admin/distribuidores');
    await user.click(await screen.findByRole('button', { name: /Publicar Farmacia Sin Contacto/ }));
    const alerts = await screen.findAllByRole('alert');
    expect(alerts.map((a) => a.textContent).join(' ')).toContain(
      'Para publicar la ficha hace falta al menos un teléfono o WhatsApp',
    );
    expect(api.PATCH).toHaveBeenCalledWith('/api/v1/distributors/admin/{id}/visibility', {
      params: { path: { id: UUID_A } },
      body: { isVisible: true },
    });
  });

  it('en la ficha, sin contacto el botón de publicar está desactivado y dice por qué', async () => {
    routeGet({ '/api/v1/distributors/admin/{id}': ok({ data: DISTRIBUTOR }) });
    await openAs('mercadeo', `/admin/distribuidores/${UUID_A}`);
    const button = await screen.findByRole('button', { name: 'Publicar en el directorio' });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription(/al menos un teléfono o WhatsApp/);
  });

  it('con teléfono, publicar envía isVisible: true', async () => {
    routeGet({
      '/api/v1/distributors/admin/{id}': ok({ data: { ...DISTRIBUTOR, phone: '+502 5555 0100' } }),
    });
    api.PATCH.mockResolvedValue(
      ok({ data: { ...DISTRIBUTOR, phone: '+502 5555 0100', isVisible: true } }),
    );
    const user = userEvent.setup();
    await openAs('mercadeo', `/admin/distribuidores/${UUID_A}`);
    await user.click(await screen.findByRole('button', { name: 'Publicar en el directorio' }));
    await waitFor(() =>
      expect(api.PATCH).toHaveBeenCalledWith(
        '/api/v1/distributors/admin/{id}/visibility',
        expect.objectContaining({ body: { isVisible: true } }),
      ),
    );
  });
});

describe('RequirePermission en las secciones de Mercadeo', () => {
  it.each([
    '/admin/catalogo',
    '/admin/catalogo/lineas',
    '/admin/catalogo/productos/nuevo',
    `/admin/catalogo/productos/${UUID_A}`,
    '/admin/blog',
    '/admin/blog/nuevo',
    `/admin/blog/${UUID_A}`,
    '/admin/distribuidores',
    `/admin/distribuidores/${UUID_A}`,
  ])('VENTAS ve el 403 en %s y no se pide nada a la API', async (url) => {
    await openAs('ventas', url);
    expect(
      await screen.findByRole('heading', { name: 'No tienes acceso a esta sección' }),
    ).toBeInTheDocument();
    expect(api.GET).not.toHaveBeenCalled();
    expect(api.PATCH).not.toHaveBeenCalled();
  });

  it('MERCADEO sí entra al editor de artículos nuevos', async () => {
    routeGet({});
    await openAs('mercadeo', '/admin/blog/nuevo');
    expect(await screen.findByRole('heading', { name: 'Nuevo artículo' })).toBeInTheDocument();
  });
});
