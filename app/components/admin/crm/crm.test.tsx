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

const SELLER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const L1 = '11111111-1111-4111-8111-111111111111';
const L2 = '22222222-2222-4222-8222-222222222222';
const L3 = '33333333-3333-4333-8333-333333333333';
const L4 = '44444444-4444-4444-8444-444444444444';

const lead = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  type: 'DISTRIBUIDOR',
  stage: 'NUEVO',
  isAttended: false,
  fullName: `Lead ${id.slice(0, 2)}`,
  email: 'lead@correo.test',
  phone: '55551234',
  companyName: 'Farmacia Uno',
  department: 'Guatemala',
  municipality: 'Mixco',
  businessType: 'Farmacia',
  estimatedVolume: 'Alto',
  assignedTo: SELLER,
  assignedToName: 'Víctor Ventas',
  createdAt: '2026-12-01T10:00:00Z',
  stageChangedAt: null,
  ...over,
});

const COLUMNS = (items: Record<string, unknown[]>) =>
  ['NUEVO', 'CONTACTADO', 'CALIFICADO', 'NEGOCIACION', 'APROBADO', 'DESCARTADO'].map((stage) => ({
    stage,
    total: (items[stage] ?? []).length,
    items: items[stage] ?? [],
  }));

const kanbanOf = (items: Record<string, unknown[]>) =>
  ok({ data: { columns: COLUMNS(items), perColumnLimit: 20 } });

const SELLERS = ok(
  listOf([
    { id: SELLER, fullName: 'Víctor Ventas', role: 'VENTAS', isActive: true },
    { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', fullName: 'Ana Admin', role: 'ADMIN', isActive: true },
    { id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', fullName: 'Marta Mercadeo', role: 'MERCADEO', isActive: true },
  ]),
);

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

configure({ asyncUtilTimeout: 4000 });

beforeEach(() => {
  MockBroadcastChannel.reset();
  for (const fn of Object.values(api)) fn.mockReset();
});

describe('kanban: qué destinos se ofrecen', () => {
  const open = async (who: Who = 'ventas') => {
    routeGet({
      '/api/v1/crm/leads/kanban': kanbanOf({
        NUEVO: [lead(L1, { fullName: 'Nuevo Uno', stage: 'NUEVO' })],
        CONTACTADO: [lead(L2, { fullName: 'Contactado Dos', stage: 'CONTACTADO' })],
        APROBADO: [lead(L3, { fullName: 'Aprobado Tres', stage: 'APROBADO' })],
        DESCARTADO: [lead(L4, { fullName: 'Descartado Cuatro', stage: 'DESCARTADO' })],
      }),
      '/api/v1/users': SELLERS,
    });
    await openAs(who, '/admin/crm/embudo');
    await screen.findByRole('link', { name: 'Nuevo Uno' });
  };

  it('NUEVO solo avanza o descarta; una etapa intermedia también retrocede', async () => {
    const user = userEvent.setup();
    await open();

    await user.click(screen.getByRole('button', { name: 'Mover a… Nuevo Uno' }));
    const g1 = screen.getByRole('group', { name: 'Mover a Nuevo Uno' });
    expect(within(g1).getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Avanzar a Contactado',
      'Descartar…',
    ]);

    await user.click(screen.getByRole('button', { name: 'Mover a… Contactado Dos' }));
    const g2 = screen.getByRole('group', { name: 'Mover a Contactado Dos' });
    expect(within(g2).getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Avanzar a Calificado',
      'Retroceder a Nuevo',
      'Descartar…',
    ]);
  });

  it('las etapas finales (Aprobado, Descartado) no ofrecen ningún movimiento', async () => {
    await open();
    expect(screen.queryByRole('button', { name: /Mover a… Aprobado Tres/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Mover a… Descartado Cuatro/ })).not.toBeInTheDocument();
    expect(screen.getAllByText('Etapa final')).toHaveLength(2);
  });
});

describe('kanban: compuertas y formularios', () => {
  const openWith = async (card: Record<string, unknown>, stage: string) => {
    routeGet({
      '/api/v1/crm/leads/kanban': kanbanOf({ [stage]: [card] }),
      '/api/v1/users': SELLERS,
    });
    const view = await openAs('admin', '/admin/crm/embudo');
    await screen.findByRole('link', { name: String(card.fullName) });
    return view;
  };

  it('avance directo cuando no hay faltantes conocidos: un solo POST, sin diálogo', async () => {
    api.POST.mockResolvedValue(ok({ data: lead(L1, { stage: 'CONTACTADO' }) }));
    const user = userEvent.setup();
    await openWith(lead(L1, { fullName: 'Nuevo Uno' }), 'NUEVO');
    await user.click(screen.getByRole('button', { name: 'Mover a… Nuevo Uno' }));
    await user.click(screen.getByRole('button', { name: 'Avanzar a Contactado' }));
    await waitFor(() =>
      expect(api.POST).toHaveBeenCalledWith('/api/v1/crm/leads/{id}/stage', {
        params: { path: { id: L1 } },
        body: { to: 'CONTACTADO' },
      }),
    );
  });

  it('compuerta fallida: muestra el 422, pide la actividad y luego avanza', async () => {
    api.POST.mockResolvedValueOnce(
      fail(422, 'MISSING_DATA_GATE', 'Faltan datos para avanzar de etapa', { missing: ['activity'] }),
    ).mockImplementation(async (path: string) =>
      path.endsWith('/activities')
        ? ok({ data: { id: 'a1', type: 'LLAMADA', note: 'Habló con el dueño' } })
        : ok({ data: lead(L1, { stage: 'CONTACTADO' }) }),
    );
    const user = userEvent.setup();
    await openWith(lead(L1, { fullName: 'Nuevo Uno' }), 'NUEVO');

    await user.click(screen.getByRole('button', { name: 'Mover a… Nuevo Uno' }));
    await user.click(screen.getByRole('button', { name: 'Avanzar a Contactado' }));

    const dialog = await screen.findByRole('alertdialog', { name: 'Avanzar a Contactado' });
    expect(within(dialog).getByText('Registra el contacto con el prospecto (bitácora)')).toBeInTheDocument();

    // Sin la nota, el formulario no envía nada.
    await user.click(within(dialog).getByRole('button', { name: 'Guardar y avanzar' }));
    expect(await within(dialog).findByText('La nota de la actividad: obligatorio')).toBeInTheDocument();
    expect(api.POST).toHaveBeenCalledTimes(1);

    await user.type(within(dialog).getByLabelText(/Nota de la actividad/), 'Habló con el dueño');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar y avanzar' }));
    await waitFor(() => expect(api.POST).toHaveBeenCalledTimes(3));
    expect(api.POST).toHaveBeenNthCalledWith(2, '/api/v1/crm/leads/{id}/activities', {
      params: { path: { id: L1 } },
      body: { type: 'LLAMADA', note: 'Habló con el dueño' },
    });
    expect(api.POST).toHaveBeenNthCalledWith(3, '/api/v1/crm/leads/{id}/stage', {
      params: { path: { id: L1 } },
      body: { to: 'CONTACTADO' },
    });
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  });

  it('CALIFICADO con datos vacíos en el resumen: pide los campos antes de llamar a la API', async () => {
    api.PATCH.mockResolvedValue(ok({ data: lead(L2) }));
    api.POST.mockResolvedValue(ok({ data: lead(L2, { stage: 'CALIFICADO' }) }));
    const user = userEvent.setup();
    await openWith(
      lead(L2, { fullName: 'Contactado Dos', stage: 'CONTACTADO', businessType: null, estimatedVolume: null }),
      'CONTACTADO',
    );
    await user.click(screen.getByRole('button', { name: 'Mover a… Contactado Dos' }));
    await user.click(screen.getByRole('button', { name: 'Avanzar a Calificado' }));

    const dialog = await screen.findByRole('alertdialog', { name: 'Avanzar a Calificado' });
    // Solo los campos que faltan.
    expect(within(dialog).queryByLabelText(/Departamento/)).not.toBeInTheDocument();
    expect(api.POST).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole('button', { name: 'Guardar y avanzar' }));
    expect(await within(dialog).findByText('Tipo de negocio: obligatorio')).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText(/Tipo de negocio/), 'Farmacia');
    await user.type(within(dialog).getByLabelText(/Volumen estimado/), '50 cajas');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar y avanzar' }));

    await waitFor(() => expect(api.POST).toHaveBeenCalledTimes(1));
    expect(api.PATCH).toHaveBeenCalledWith('/api/v1/crm/leads/{id}', {
      params: { path: { id: L2 } },
      body: { businessType: 'Farmacia', estimatedVolume: '50 cajas' },
    });
  });

  it('retroceso: exige nota y la envía', async () => {
    api.POST.mockResolvedValue(ok({ data: lead(L2, { stage: 'NUEVO' }) }));
    const user = userEvent.setup();
    await openWith(lead(L2, { fullName: 'Contactado Dos', stage: 'CONTACTADO' }), 'CONTACTADO');
    await user.click(screen.getByRole('button', { name: 'Mover a… Contactado Dos' }));
    await user.click(screen.getByRole('button', { name: 'Retroceder a Nuevo' }));

    const dialog = await screen.findByRole('alertdialog', { name: 'Retroceder a Nuevo' });
    await user.click(within(dialog).getByRole('button', { name: 'Retroceder' }));
    expect(await within(dialog).findByText('La nota: obligatorio')).toBeInTheDocument();
    expect(api.POST).not.toHaveBeenCalled();

    await user.type(within(dialog).getByLabelText(/Nota del retroceso/), 'Pidió esperar al próximo mes');
    await user.click(within(dialog).getByRole('button', { name: 'Retroceder' }));
    await waitFor(() =>
      expect(api.POST).toHaveBeenCalledWith('/api/v1/crm/leads/{id}/stage', {
        params: { path: { id: L2 } },
        body: { to: 'NUEVO', note: 'Pidió esperar al próximo mes' },
      }),
    );
  });

  it('descarte: motivo obligatorio y, con "Otro", también la nota', async () => {
    api.POST.mockResolvedValue(ok({ data: lead(L1, { stage: 'DESCARTADO' }) }));
    const user = userEvent.setup();
    await openWith(lead(L1, { fullName: 'Nuevo Uno' }), 'NUEVO');
    await user.click(screen.getByRole('button', { name: 'Mover a… Nuevo Uno' }));
    await user.click(screen.getByRole('button', { name: 'Descartar…' }));

    const dialog = await screen.findByRole('alertdialog', { name: 'Descartar prospecto' });
    await user.click(within(dialog).getByRole('button', { name: 'Descartar' }));
    expect(await within(dialog).findByText('Elige el motivo del descarte')).toBeInTheDocument();

    await user.selectOptions(within(dialog).getByLabelText(/Motivo del descarte/), 'OTRO');
    await user.click(within(dialog).getByRole('button', { name: 'Descartar' }));
    expect(
      await within(dialog).findByText(/es obligatorio cuando eliges "Otro motivo"/),
    ).toBeInTheDocument();
    expect(api.POST).not.toHaveBeenCalled();

    await user.type(within(dialog).getByLabelText(/Nota del descarte/), 'Cerró el negocio');
    await user.click(within(dialog).getByRole('button', { name: 'Descartar' }));
    await waitFor(() =>
      expect(api.POST).toHaveBeenCalledWith('/api/v1/crm/leads/{id}/stage', {
        params: { path: { id: L1 } },
        body: { to: 'DESCARTADO', discardReason: 'OTRO', discardNote: 'Cerró el negocio' },
      }),
    );
  });
});

describe('RBAC en la interfaz del CRM', () => {
  const DETAIL = {
    ...lead(L1, { fullName: 'Lead Detalle', stage: 'CONTACTADO' }),
    legalName: null,
    nit: null,
    message: 'Quiero distribuir',
    source: 'web',
    consentAt: '2026-12-01T10:00:00Z',
    discardReason: null,
    discardNote: null,
    updatedAt: '2026-12-01T10:00:00Z',
    activities: [
      { id: 'a1', type: 'SISTEMA', note: 'Prospecto recibido desde el formulario web', createdAt: '2026-12-01T10:00:00Z' },
    ],
  };

  it('ADMIN ve asignación, borrado y el filtro de vendedor', async () => {
    routeGet({ '/api/v1/crm/leads/{id}': ok({ data: DETAIL }), '/api/v1/users': SELLERS });
    await openAs('admin', `/admin/leads/${L1}`);
    expect(await screen.findByRole('heading', { name: 'Lead Detalle' })).toBeInTheDocument();
    expect(await screen.findByLabelText('Vendedor')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar asignación' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Borrar prospecto' })).toBeInTheDocument();
    // Solo vendedores o administradores activos como destino.
    const select = screen.getByLabelText('Vendedor');
    await waitFor(() => expect(within(select).getAllByRole('option')).toHaveLength(3));
    expect(within(select).queryByRole('option', { name: 'Marta Mercadeo' })).not.toBeInTheDocument();
  });

  it('VENTAS no ve controles de ADMIN ni pide la lista de usuarios', async () => {
    routeGet({ '/api/v1/crm/leads/{id}': ok({ data: DETAIL }), '/api/v1/users': SELLERS });
    await openAs('ventas', `/admin/leads/${L1}`);
    expect(await screen.findByRole('heading', { name: 'Lead Detalle' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Vendedor')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar asignación' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Borrar prospecto' })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Vendedor asignado' })).toHaveTextContent('Víctor Ventas');
    expect(api.GET.mock.calls.some(([p]) => p === '/api/v1/users')).toBe(false);
  });

  it('el listado de VENTAS no ofrece el filtro de vendedor y nunca manda assignedTo', async () => {
    routeGet({ '/api/v1/crm/leads': ok(listOf([lead(L1)])), '/api/v1/users': SELLERS });
    await openAs('ventas', '/admin/leads?vendedor=unassigned');
    await screen.findByRole('link', { name: 'Lead 11' });
    expect(screen.queryByLabelText('Vendedor')).not.toBeInTheDocument();
    const call = api.GET.mock.calls.find(([p]) => p === '/api/v1/crm/leads');
    expect(call?.[1].params.query.assignedTo).toBeUndefined();
  });

  it('el listado de ADMIN sí ofrece el filtro y lo envía', async () => {
    routeGet({ '/api/v1/crm/leads': ok(listOf([lead(L1)])), '/api/v1/users': SELLERS });
    await openAs('admin', '/admin/leads?vendedor=unassigned');
    await screen.findByRole('link', { name: 'Lead 11' });
    expect(screen.getByLabelText('Vendedor')).toBeInTheDocument();
    const call = api.GET.mock.calls.find(([p]) => p === '/api/v1/crm/leads');
    expect(call?.[1].params.query.assignedTo).toBe('unassigned');
  });

  it('MERCADEO recibe la página 403 en las rutas del CRM', async () => {
    routeGet({});
    await openAs('mercadeo', '/admin/crm/embudo');
    expect(await screen.findByRole('heading', { name: 'No tienes acceso a esta sección' })).toBeInTheDocument();
    expect(api.GET).not.toHaveBeenCalled();
  });

  it('borrar pide confirmación y llama a DELETE', async () => {
    routeGet({ '/api/v1/crm/leads/{id}': ok({ data: DETAIL }), '/api/v1/users': SELLERS });
    api.DELETE.mockResolvedValue({ response: new Response(null, { status: 204 }) });
    const user = userEvent.setup();
    await openAs('admin', `/admin/leads/${L1}`);
    await user.click(await screen.findByRole('button', { name: 'Borrar prospecto' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Borrar el prospecto' });
    expect(api.DELETE).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Borrar prospecto' }));
    await waitFor(() =>
      expect(api.DELETE).toHaveBeenCalledWith('/api/v1/crm/leads/{id}', { params: { path: { id: L1 } } }),
    );
  });
});

describe('exportación CSV', () => {
  const csv = (rows: number) =>
    '﻿Tipo,Nombre\r\n' + Array.from({ length: rows }, (_, i) => `DISTRIBUIDOR,Lead ${i}`).join('\r\n') + '\r\n';

  const exportResult = (rows: number, headers: Record<string, string> = {}) => ({
    data: new Blob([csv(rows)], { type: 'text/csv' }),
    response: new Response(null, {
      status: 200,
      headers: { 'Content-Disposition': 'attachment; filename="prospectos-2026-12-05.csv"', ...headers },
    }),
  });

  const setup = async (exportReply: unknown, url = '/admin/leads?etapa=NUEVO&q=farm') => {
    routeGet({
      '/api/v1/crm/leads': ok(listOf([lead(L1)])),
      '/api/v1/crm/leads/export.csv': exportReply,
      '/api/v1/users': SELLERS,
    });
    const created = vi.fn(() => 'blob:prueba');
    URL.createObjectURL = created;
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    await openAs('admin', url);
    await screen.findByRole('link', { name: 'Lead 11' });
    return { created, click };
  };

  it('descarga con fetch + blob, respeta los filtros y no usa enlace directo', async () => {
    const { created, click } = await setup(exportResult(3));
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Exportar CSV' }));
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    const [path, options] = api.GET.mock.calls.find(([p]) => p === '/api/v1/crm/leads/export.csv') ?? [];
    expect(path).toBe('/api/v1/crm/leads/export.csv');
    expect(options.parseAs).toBe('blob');
    expect(options.params.query).toMatchObject({ stage: 'NUEVO', q: 'farm' });
    expect(options.params.query.page).toBeUndefined();
    expect(created).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Descarga lista: prospectos-2026-12-05.csv.')).toBeInTheDocument();
  });

  it('avisa si el archivo viene recortado (X-Export-Truncated)', async () => {
    await setup(exportResult(3, { 'X-Export-Truncated': 'true' }));
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Exportar CSV' }));
    expect(await screen.findByText(/El archivo se recortó a 5.000 filas/)).toBeInTheDocument();
  });

  it('deduce el recorte por tamaño cuando el navegador no puede leer la cabecera', async () => {
    await setup(exportResult(5000));
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Exportar CSV' }));
    expect(await screen.findByText(/El archivo se recortó/)).toBeInTheDocument();
  });

  it('429: explica el límite de 10 por hora y no descarga nada', async () => {
    const { click } = await setup(fail(429, 'RATE_LIMITED', 'Demasiadas solicitudes'));
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Exportar CSV' }));
    expect(await screen.findByText(/límite de 10 exportaciones por hora/)).toBeInTheDocument();
    expect(click).not.toHaveBeenCalled();
  });
});

describe('dashboard', () => {
  it('muestra totales, conversión y la carga por vendedor, con el rango en la consulta', async () => {
    routeGet({
      '/api/v1/crm/dashboard': ok({
        data: {
          range: { from: null, to: null },
          distributors: {
            total: 8,
            approved: 2,
            conversionRate: 0.25,
            byStage: { NUEVO: 3, CONTACTADO: 1, CALIFICADO: 1, NEGOCIACION: 1, APROBADO: 2, DESCARTADO: 0 },
          },
          bySeller: [
            { userId: SELLER, name: 'Víctor Ventas', total: 8, byStage: { NUEVO: 3, APROBADO: 2 } },
          ],
          pendingClients: 4,
        },
      }),
    });
    await openAs('ventas', '/admin/crm?desde=2026-12-01&hasta=2026-12-05');
    expect(await screen.findByText('25 %')).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Víctor Ventas' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Prospectos por vendedor y etapa' })).toBeInTheDocument();
    const call = api.GET.mock.calls.find(([p]) => p === '/api/v1/crm/dashboard');
    expect(call?.[1].params.query).toEqual({ from: '2026-12-01', to: '2026-12-05' });
  });
});
