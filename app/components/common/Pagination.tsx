import { Link } from 'react-router';

import { cn } from '~/lib/utils';

type PaginationProps = {
  page: number;
  totalPages: number;
  /** Devuelve el `to` (con search params) de una página. */
  hrefFor: (page: number) => string;
};

/** Páginas visibles: primera, última y una ventana alrededor de la actual. */
export function pageWindow(page: number, total: number): (number | 'gap')[] {
  const set = new Set([1, total, page - 1, page, page + 1]);
  const pages = [...set].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: (number | 'gap')[] = [];
  pages.forEach((p, i) => {
    const prev = pages[i - 1];
    if (prev !== undefined && p - prev > 1) out.push('gap');
    out.push(p);
  });
  return out;
}

const base = 'inline-flex h-11 min-w-11 items-center justify-center border px-3 text-sm';

export function Pagination({ page, totalPages, hrefFor }: PaginationProps) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Paginación" className="mt-12">
      <ul className="flex flex-wrap items-center gap-2">
        {page > 1 && (
          <li>
            <Link to={hrefFor(page - 1)} rel="prev" className={cn(base, 'border-line')}>
              Anterior
            </Link>
          </li>
        )}
        {pageWindow(page, totalPages).map((p, i) =>
          p === 'gap' ? (
            <li key={`gap-${i}`} aria-hidden="true" className="px-1 text-muted">
              …
            </li>
          ) : (
            <li key={p}>
              <Link
                to={hrefFor(p)}
                aria-label={`Página ${p}`}
                aria-current={p === page ? 'page' : undefined}
                className={cn(
                  base,
                  p === page ? 'border-ink bg-ink text-background' : 'border-line hover:border-ink',
                )}
              >
                {p}
              </Link>
            </li>
          ),
        )}
        {page < totalPages && (
          <li>
            <Link to={hrefFor(page + 1)} rel="next" className={cn(base, 'border-line')}>
              Siguiente
            </Link>
          </li>
        )}
      </ul>
    </nav>
  );
}
