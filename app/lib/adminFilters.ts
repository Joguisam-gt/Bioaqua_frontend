import type { UserFilters, UserRole, UserStatus } from '~/api/queries/admin/users';
import type { PostAdminFilters, PostStatus } from '~/api/queries/admin/blog';
import type { ProductAdminFilters } from '~/api/queries/admin/catalog';
import type { DateRange, LeadFilters, LeadType } from '~/api/queries/admin/crm';
import type { DistributorAdminFilters } from '~/api/queries/admin/distributors';
import { ALL_STAGES } from '~/lib/funnel';
import { USER_ROLES } from '~/lib/schemas/users';

/**
 * Filtros de los listados del panel en la URL (compartibles, sobreviven a recargar).
 * Un cambio de filtro vuelve a la página 1 salvo que el parche indique `page`.
 */
const clean = (v: string | null, max: number): string | undefined => {
  const t = v?.trim().slice(0, max);
  return t ? t : undefined;
};

const parsePage = (v: string | null): number => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 ? n : 1;
};

const oneOf = <T extends string>(v: string | null, allowed: readonly T[]): T | undefined =>
  allowed.includes(v as T) ? (v as T) : undefined;

function toParams(values: Record<string, string | number | undefined>): URLSearchParams {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(values)) {
    if (v === undefined || v === '') continue;
    if (k === 'pagina' && v === 1) continue;
    sp.set(k, String(v));
  }
  return sp;
}

function nextPage<F extends { page: number }>(patch: Partial<F>, next: F): number {
  if ('page' in patch) return next.page;
  const changed = Object.keys(patch).some((k) => k !== 'page');
  return changed ? 1 : next.page;
}

// ---- Productos: ?q=&linea=<id>&disponible=true|false&pagina=
export function parseProductFilters(sp: URLSearchParams): ProductAdminFilters {
  return {
    q: clean(sp.get('q'), 100),
    lineId: clean(sp.get('linea'), 40),
    available: oneOf(sp.get('disponible'), ['true', 'false'] as const),
    page: parsePage(sp.get('pagina')),
  };
}

export function buildProductParams(
  current: ProductAdminFilters,
  patch: Partial<ProductAdminFilters> = {},
): URLSearchParams {
  const next = { ...current, ...patch };
  return toParams({
    q: next.q,
    linea: next.lineId,
    disponible: next.available,
    pagina: nextPage(patch, next),
  });
}

// ---- Blog: ?q=&estado=BORRADOR|PUBLICADO&pagina=
export const POST_STATUSES: readonly PostStatus[] = ['BORRADOR', 'PUBLICADO'];

export function parsePostFilters(sp: URLSearchParams): PostAdminFilters {
  return {
    q: clean(sp.get('q'), 100),
    status: oneOf(sp.get('estado'), POST_STATUSES),
    page: parsePage(sp.get('pagina')),
  };
}

export function buildPostParams(
  current: PostAdminFilters,
  patch: Partial<PostAdminFilters> = {},
): URLSearchParams {
  const next = { ...current, ...patch };
  return toParams({ q: next.q, estado: next.status, pagina: nextPage(patch, next) });
}

// ---- Distribuidores: ?q=&departamento=&visible=true|false&pagina=
export function parseDistributorFilters(sp: URLSearchParams): DistributorAdminFilters {
  return {
    q: clean(sp.get('q'), 100),
    department: clean(sp.get('departamento'), 80),
    visible: oneOf(sp.get('visible'), ['true', 'false'] as const),
    page: parsePage(sp.get('pagina')),
  };
}

export function buildDistributorParams(
  current: DistributorAdminFilters,
  patch: Partial<DistributorAdminFilters> = {},
): URLSearchParams {
  const next = { ...current, ...patch };
  return toParams({
    q: next.q,
    departamento: next.department,
    visible: next.visible,
    pagina: nextPage(patch, next),
  });
}

// ---- CRM: ?q=&tipo=&etapa=&vendedor=<uuid|unassigned>&atendido=&desde=&hasta=&pagina=
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const isoDate = (v: string | null): string | undefined => {
  const t = v?.trim();
  return t && ISO_DATE.test(t) && !Number.isNaN(Date.parse(t)) ? t : undefined;
};
const LEAD_TYPES: readonly LeadType[] = ['DISTRIBUIDOR', 'CLIENTE'];

export function parseLeadFilters(sp: URLSearchParams): LeadFilters {
  return {
    q: clean(sp.get('q'), 100),
    type: oneOf(sp.get('tipo'), LEAD_TYPES),
    stage: oneOf(sp.get('etapa'), ALL_STAGES),
    assignedTo: clean(sp.get('vendedor'), 40),
    attended: oneOf(sp.get('atendido'), ['true', 'false'] as const),
    from: isoDate(sp.get('desde')),
    to: isoDate(sp.get('hasta')),
    page: parsePage(sp.get('pagina')),
  };
}

export function buildLeadParams(
  current: LeadFilters,
  patch: Partial<LeadFilters> = {},
): URLSearchParams {
  const next = { ...current, ...patch };
  return toParams({
    q: next.q,
    tipo: next.type,
    etapa: next.stage,
    vendedor: next.assignedTo,
    atendido: next.attended,
    desde: next.from,
    hasta: next.to,
    pagina: nextPage(patch, next),
  });
}

/** Rango de fechas del dashboard: ?desde=YYYY-MM-DD&hasta=YYYY-MM-DD. */
export function parseDateRange(sp: URLSearchParams): DateRange {
  return { from: isoDate(sp.get('desde')), to: isoDate(sp.get('hasta')) };
}

export function buildDateRangeParams(range: DateRange): URLSearchParams {
  return toParams({ desde: range.from, hasta: range.to });
}

// ---- Usuarios: ?rol=ADMIN|MERCADEO|VENTAS&estado=activo|suspendido&pagina=
const USER_STATUS_PARAM = { activo: 'active', suspendido: 'suspended' } as const;

export function parseUserFilters(sp: URLSearchParams): UserFilters {
  const estado = oneOf(sp.get('estado'), ['activo', 'suspendido'] as const);
  return {
    role: oneOf<UserRole>(sp.get('rol'), USER_ROLES),
    status: estado ? USER_STATUS_PARAM[estado] : undefined,
    page: parsePage(sp.get('pagina')),
  };
}

export function buildUserParams(
  current: UserFilters,
  patch: Partial<UserFilters> = {},
): URLSearchParams {
  const next = { ...current, ...patch };
  const status: UserStatus | undefined = next.status;
  return toParams({
    rol: next.role,
    estado: status === 'active' ? 'activo' : status === 'suspended' ? 'suspendido' : undefined,
    pagina: nextPage(patch, next),
  });
}
