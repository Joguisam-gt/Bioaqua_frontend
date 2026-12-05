import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import { api } from '~/api/client';
import { ApiError, unwrap, unwrapPaginated, type Paginated } from '~/api/errors';
import type { components } from '~/api/schema';
import { userKeys } from '~/api/queries/admin/users';
import type { GateLeadField, Stage } from '~/lib/funnel';
import type { LeadUpdateBody } from '~/lib/schemas/crm';

export type LeadSummary = components['schemas']['LeadSummary'];
export type LeadDetail = components['schemas']['LeadDetail'];
export type LeadWithActivities = components['schemas']['LeadDetailWithActivities'];
export type LeadActivity = components['schemas']['Activity'];
export type CrmDashboard = components['schemas']['Dashboard'];
export type CrmUser = components['schemas']['User'];

export type LeadType = 'DISTRIBUIDOR' | 'CLIENTE';

/** Filtros del listado y de la exportación (viven en la URL: ver `lib/adminFilters.ts`). */
export type LeadFilters = {
  q?: string;
  type?: LeadType;
  stage?: Stage;
  /** UUID del vendedor o `unassigned` (solo ADMIN: a VENTAS la API lo ignora). */
  assignedTo?: string;
  attended?: 'true' | 'false';
  from?: string;
  to?: string;
  page: number;
};

export type DateRange = { from?: string; to?: string };

export type KanbanColumn = { stage: Stage; total: number; items: LeadSummary[] };
export type Kanban = { columns: KanbanColumn[]; perColumnLimit: number };

export const crmKeys = {
  all: ['admin', 'crm'] as const,
  dashboard: (range: object) => [...crmKeys.all, 'dashboard', range] as const,
  leads: (filters: object) => [...crmKeys.all, 'leads', filters] as const,
  kanban: (q: string | undefined) => [...crmKeys.all, 'kanban', q ?? ''] as const,
  lead: (id: string) => [...crmKeys.all, 'lead', id] as const,
};

// ---- Lecturas ------------------------------------------------------------------------------

export async function fetchDashboard(range: DateRange): Promise<CrmDashboard> {
  return unwrap<CrmDashboard>(
    await api.GET('/api/v1/crm/dashboard', { params: { query: range } }),
  );
}

export const dashboardQuery = (range: DateRange) =>
  queryOptions({
    queryKey: crmKeys.dashboard(range),
    queryFn: () => fetchDashboard(range),
    placeholderData: keepPreviousData,
  });

const filterQuery = (f: Omit<LeadFilters, 'page'>) => ({
  q: f.q,
  type: f.type,
  stage: f.stage,
  assignedTo: f.assignedTo,
  attended: f.attended,
  from: f.from,
  to: f.to,
});

export async function fetchLeads(
  filters: LeadFilters,
  limit = 20,
): Promise<Paginated<LeadSummary>> {
  return unwrapPaginated<LeadSummary>(
    await api.GET('/api/v1/crm/leads', {
      params: { query: { ...filterQuery(filters), page: filters.page, limit } },
    }),
  );
}

export const leadsQuery = (filters: LeadFilters) =>
  queryOptions({
    queryKey: crmKeys.leads(filters),
    queryFn: () => fetchLeads(filters),
    placeholderData: keepPreviousData,
  });

export async function fetchKanban(q?: string, limit = 20): Promise<Kanban> {
  const data = unwrap<{
    columns?: { stage?: Stage; total?: number; items?: LeadSummary[] }[];
    perColumnLimit?: number;
  }>(await api.GET('/api/v1/crm/leads/kanban', { params: { query: { q, limit } } }));
  return {
    perColumnLimit: data.perColumnLimit ?? limit,
    columns: (data.columns ?? []).flatMap((c) =>
      c.stage ? [{ stage: c.stage, total: c.total ?? 0, items: c.items ?? [] }] : [],
    ),
  };
}

export const kanbanQuery = (q?: string) =>
  queryOptions({
    queryKey: crmKeys.kanban(q),
    queryFn: () => fetchKanban(q),
    placeholderData: keepPreviousData,
  });

export async function fetchLead(id: string): Promise<LeadWithActivities> {
  return unwrap<LeadWithActivities>(
    await api.GET('/api/v1/crm/leads/{id}', { params: { path: { id } } }),
  );
}

export const leadQuery = (id: string) =>
  queryOptions({ queryKey: crmKeys.lead(id), queryFn: () => fetchLead(id) });

/** Usuarios activos a los que se puede asignar un prospecto (VENTAS o ADMIN). Solo ADMIN puede listarlos. */
export async function fetchSellers(): Promise<CrmUser[]> {
  const page = unwrapPaginated<CrmUser>(
    await api.GET('/api/v1/users', { params: { query: { status: 'active', limit: 100 } } }),
  );
  return page.data.filter((u) => u.role === 'VENTAS' || u.role === 'ADMIN');
}

export const sellersQuery = () =>
  queryOptions({ queryKey: userKeys.sellers(), queryFn: fetchSellers, staleTime: 60_000 });

// ---- Escrituras ----------------------------------------------------------------------------

export type StageChange = {
  to: Stage;
  note?: string;
  discardReason?: NonNullable<LeadDetail['discardReason']>;
  discardNote?: string;
};

export async function changeStage(id: string, body: StageChange): Promise<LeadDetail> {
  return unwrap<LeadDetail>(
    await api.POST('/api/v1/crm/leads/{id}/stage', { params: { path: { id } }, body }),
  );
}

export async function updateLead(
  id: string,
  body: LeadUpdateBody | Partial<Record<GateLeadField, string>>,
): Promise<LeadDetail> {
  return unwrap<LeadDetail>(
    await api.PATCH('/api/v1/crm/leads/{id}', { params: { path: { id } }, body }),
  );
}

export async function setAttended(id: string, isAttended: boolean): Promise<LeadDetail> {
  return unwrap<LeadDetail>(
    await api.PATCH('/api/v1/crm/leads/{id}/attended', {
      params: { path: { id } },
      body: { isAttended },
    }),
  );
}

export async function addActivity(
  id: string,
  body: { type: 'NOTA' | 'LLAMADA' | 'WHATSAPP' | 'CORREO' | 'REUNION'; note: string },
): Promise<LeadActivity> {
  return unwrap<LeadActivity>(
    await api.POST('/api/v1/crm/leads/{id}/activities', { params: { path: { id } }, body }),
  );
}

export async function assignLead(id: string, userId: string | null): Promise<LeadDetail> {
  return unwrap<LeadDetail>(
    await api.PATCH('/api/v1/crm/leads/{id}/assign', { params: { path: { id } }, body: { userId } }),
  );
}

export async function deleteLead(id: string): Promise<void> {
  const result = await api.DELETE('/api/v1/crm/leads/{id}', { params: { path: { id } } });
  if (result.error !== undefined) {
    throw ApiError.fromResponse(result.response.status, result.error);
  }
}

// ---- Exportación CSV -----------------------------------------------------------------------

/** El backend recorta a 5000 filas (`EXPORT_MAX_ROWS`). */
export const EXPORT_MAX_ROWS = 5000;

export type CsvExport = { blob: Blob; filename: string; truncated: boolean };

/** Cuenta las filas de datos de un CSV (sin la cabecera) por saltos de línea CRLF. */
export function countCsvRows(text: string): number {
  const lines = text.replace(/^\uFEFF/, '').split('\r\n').filter((l) => l !== '');
  return Math.max(0, lines.length - 1);
}

function filenameFrom(header: string | null): string {
  const match = header?.match(/filename="?([^";]+)"?/i);
  if (match?.[1]) return match[1];
  return `prospectos-${new Date().toISOString().slice(0, 10)}.csv`;
}

/**
 * Pide el CSV con el cliente `api` (lleva el token en memoria y refresca si caduca) y lo entrega como
 * `Blob`. Nunca se usa un enlace directo: el token no puede ir en la URL. `truncated` viene de
 * `X-Export-Truncated`; si el navegador no puede leer la cabecera (CORS no la expone hoy) se deduce del
 * tamaño: una exportación con 5000 filas está recortada o justo en el tope.
 */
export async function exportLeadsCsv(filters: Omit<LeadFilters, 'page'>): Promise<CsvExport> {
  const result = await api.GET('/api/v1/crm/leads/export.csv', {
    params: { query: filterQuery(filters) },
    parseAs: 'blob',
  });
  if (result.error !== undefined || result.data === undefined) {
    throw ApiError.fromResponse(result.response.status, result.error);
  }
  const blob = result.data as unknown as Blob;
  const header = result.response.headers.get('X-Export-Truncated')?.toLowerCase() === 'true';
  const truncated = header || countCsvRows(await blob.text()) >= EXPORT_MAX_ROWS;
  return {
    blob,
    truncated,
    filename: filenameFrom(result.response.headers.get('Content-Disposition')),
  };
}

/** Dispara la descarga de un `Blob` con un enlace temporal `blob:` (no expone el token). */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
