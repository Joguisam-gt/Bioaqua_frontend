/**
 * Estado de los filtros públicos en la URL (search params), para que sea compartible.
 * Funciones puras: leen `URLSearchParams` y devuelven filtros normalizados, o al revés.
 */

export type CatalogFilters = { line?: string; need?: string; q?: string; page: number };
export type BlogFilters = { tag?: string; page: number };
export type DistributorFilters = { department?: string; page: number };

const clean = (v: string | null, max: number): string | undefined => {
  const t = v?.trim().slice(0, max);
  return t ? t : undefined;
};

const parsePage = (v: string | null): number => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 ? n : 1;
};

/** Escribe solo los valores con contenido; `page=1` se omite. */
function toParams(values: Record<string, string | number | undefined>): URLSearchParams {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(values)) {
    if (v === undefined || v === '') continue;
    if (k === 'pagina' && v === 1) continue;
    sp.set(k, String(v));
  }
  return sp;
}

export function parseCatalogFilters(sp: URLSearchParams): CatalogFilters {
  return {
    line: clean(sp.get('linea'), 200),
    need: clean(sp.get('necesidad'), 60),
    q: clean(sp.get('q'), 100),
    page: parsePage(sp.get('pagina')),
  };
}

/** Un cambio de filtro vuelve a la página 1 salvo que el parche indique `page`. */
export function buildCatalogParams(
  current: CatalogFilters,
  patch: Partial<CatalogFilters> = {},
): URLSearchParams {
  const next = { ...current, ...patch };
  const filtersChanged = (['line', 'need', 'q'] as const).some((k) => k in patch);
  const page = 'page' in patch ? next.page : filtersChanged ? 1 : next.page;
  return toParams({ linea: next.line, necesidad: next.need, q: next.q, pagina: page });
}

export function parseBlogFilters(sp: URLSearchParams): BlogFilters {
  return { tag: clean(sp.get('etiqueta'), 40), page: parsePage(sp.get('pagina')) };
}

export function buildBlogParams(
  current: BlogFilters,
  patch: Partial<BlogFilters> = {},
): URLSearchParams {
  const next = { ...current, ...patch };
  const page = 'page' in patch ? next.page : 'tag' in patch ? 1 : next.page;
  return toParams({ etiqueta: next.tag, pagina: page });
}

export function parseDistributorFilters(sp: URLSearchParams): DistributorFilters {
  return { department: clean(sp.get('departamento'), 80), page: parsePage(sp.get('pagina')) };
}

export function buildDistributorParams(
  current: DistributorFilters,
  patch: Partial<DistributorFilters> = {},
): URLSearchParams {
  const next = { ...current, ...patch };
  const page = 'page' in patch ? next.page : 'department' in patch ? 1 : next.page;
  return toParams({ departamento: next.department, pagina: page });
}

/** Convierte params en query string con `?` inicial (o cadena vacía). */
export const toSearch = (sp: URLSearchParams): string => {
  const s = sp.toString();
  return s ? `?${s}` : '';
};
