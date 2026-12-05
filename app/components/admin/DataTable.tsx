import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';
import { useId, useMemo, useState, type ReactNode } from 'react';

import { cn } from '~/lib/utils';

export type Column<T> = {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  /** Si existe, el encabezado ordena las filas de la página actual por este valor. */
  sortValue?: (row: T) => string | number;
  className?: string;
};

type Selection = {
  selected: ReadonlySet<string>;
  onToggle: (id: string) => void;
  onToggleAll: () => void;
};

type SortState = { key: string; dir: 'asc' | 'desc' } | null;

/**
 * Tabla accesible y reutilizable: `<caption>` (visible u oculto), encabezados `scope="col"`,
 * selección múltiple opcional con casillas etiquetadas y ordenación local barata (solo la página
 * cargada) con `aria-sort`. Se desplaza en horizontal en pantallas estrechas.
 */
export function DataTable<T>({
  caption,
  captionVisible = false,
  columns,
  rows,
  getRowId,
  rowLabel,
  selection,
  busy = false,
}: {
  caption: string;
  captionVisible?: boolean;
  columns: readonly Column<T>[];
  rows: readonly T[];
  getRowId: (row: T) => string;
  /** Nombre accesible de la fila (para la casilla de selección). */
  rowLabel?: (row: T) => string;
  selection?: Selection;
  /** Muestra la tabla atenuada mientras se recarga. */
  busy?: boolean;
}) {
  const [sort, setSort] = useState<SortState>(null);
  const uid = useId();

  const sorted = useMemo(() => {
    const col = sort ? columns.find((c) => c.key === sort.key) : undefined;
    if (!sort || !col?.sortValue) return rows;
    const dir = sort.dir === 'asc' ? 1 : -1;
    const value = col.sortValue;
    return [...rows].sort((a, b) => {
      const x = value(a);
      const y = value(b);
      if (typeof x === 'number' && typeof y === 'number') return (x - y) * dir;
      return String(x).localeCompare(String(y), 'es') * dir;
    });
  }, [rows, columns, sort]);

  const allSelected = selection
    ? rows.length > 0 && rows.every((r) => selection.selected.has(getRowId(r)))
    : false;
  const someSelected = selection ? rows.some((r) => selection.selected.has(getRowId(r))) : false;

  const toggleSort = (key: string) =>
    setSort((s) => {
      if (!s || s.key !== key) return { key, dir: 'asc' };
      if (s.dir === 'asc') return { key, dir: 'desc' };
      return null;
    });

  return (
    <div
      className={cn('overflow-x-auto border border-line bg-surface', busy && 'opacity-60')}
      aria-busy={busy || undefined}
    >
      <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
        <caption
          className={cn(captionVisible ? 'border-b border-line p-4 text-left text-lg' : 'sr-only')}
        >
          {caption}
        </caption>
        <thead className="border-b border-line bg-background text-xs uppercase tracking-wide-nav text-muted">
          <tr>
            {selection && (
              <th scope="col" className="w-12 px-4 py-3">
                <input
                  type="checkbox"
                  className="size-5 accent-ink"
                  aria-label="Seleccionar todas las filas de esta página"
                  checked={allSelected}
                  ref={(el) => {
                    if (el) el.indeterminate = !allSelected && someSelected;
                  }}
                  onChange={selection.onToggleAll}
                />
              </th>
            )}
            {columns.map((col) => {
              const active = sort?.key === col.key ? sort.dir : null;
              return (
                <th
                  key={col.key}
                  scope="col"
                  className={cn('px-4 py-3 font-medium', col.className)}
                  aria-sort={
                    col.sortValue
                      ? active === 'asc'
                        ? 'ascending'
                        : active === 'desc'
                          ? 'descending'
                          : 'none'
                      : undefined
                  }
                >
                  {col.sortValue ? (
                    <button
                      type="button"
                      className="inline-flex min-h-9 items-center gap-1 uppercase tracking-wide-nav hover:text-foreground"
                      onClick={() => toggleSort(col.key)}
                    >
                      {col.header}
                      {active === 'asc' ? (
                        <ArrowUp aria-hidden="true" className="size-3.5" />
                      ) : active === 'desc' ? (
                        <ArrowDown aria-hidden="true" className="size-3.5" />
                      ) : (
                        <ChevronsUpDown aria-hidden="true" className="size-3.5" />
                      )}
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {sorted.map((row) => {
            const id = getRowId(row);
            const checked = selection?.selected.has(id) ?? false;
            return (
              <tr key={id} className={cn(checked && 'bg-background')}>
                {selection && (
                  <td className="px-4 py-3">
                    <input
                      id={`${uid}-${id}`}
                      type="checkbox"
                      className="size-5 accent-ink"
                      aria-label={`Seleccionar ${rowLabel ? rowLabel(row) : id}`}
                      checked={checked}
                      onChange={() => selection.onToggle(id)}
                    />
                  </td>
                )}
                {columns.map((col) => (
                  <td key={col.key} className={cn('px-4 py-3 align-middle', col.className)}>
                    {col.cell(row)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
