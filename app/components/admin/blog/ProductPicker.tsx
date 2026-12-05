import { useQuery } from '@tanstack/react-query';
import { useId, useState, type KeyboardEvent } from 'react';

import { adminProductsQuery } from '~/api/queries/admin/catalog';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { MAX_PRODUCTS } from '~/lib/schemas/blog';

export type PickedProduct = { id: string; name: string; sku?: string; isAvailable?: boolean };

/**
 * Productos ligados a un artículo: buscador (catálogo admin) + lista ordenable. El orden de la lista
 * es el `position` que guarda el backend (solo los productos disponibles se muestran al público).
 */
export function ProductPicker({
  ids,
  known,
  onChange,
  onLearn,
}: {
  ids: readonly string[];
  /** Datos de los productos ya elegidos (nombre, SKU) para mostrarlos. */
  known: Readonly<Record<string, PickedProduct>>;
  onChange: (next: string[]) => void;
  /** Recuerda los datos de un producto recién añadido. */
  onLearn: (product: PickedProduct) => void;
}) {
  const searchId = useId();
  const [draft, setDraft] = useState('');
  const [q, setQ] = useState('');
  const results = useQuery({
    ...adminProductsQuery({ q: q || undefined, page: 1, limit: 8 }),
    enabled: q.length > 0,
  });
  const full = ids.length >= MAX_PRODUCTS;

  // Sin <form> propio: este componente vive dentro del formulario del artículo (no se anidan formularios).
  const search = () => setQ(draft.trim());
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      search();
    }
  };

  const move = (index: number, to: number) => {
    const next = [...ids];
    const [item] = next.splice(index, 1);
    if (item) next.splice(to, 0, item);
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-4">
      {ids.length === 0 ? (
        <p className="text-sm text-muted">No hay productos ligados.</p>
      ) : (
        <ol className="flex flex-col gap-2" aria-label="Productos ligados, en orden">
          {ids.map((id, index) => {
            const p = known[id];
            const name = p?.name ?? 'Producto';
            return (
              <li
                key={id}
                className="flex flex-wrap items-center justify-between gap-2 border border-line bg-background px-3 py-1"
              >
                <span>
                  <span className="text-muted">{index + 1}.</span> {name}
                  {p?.sku && <span className="ml-2 text-xs text-muted">SKU {p.sku}</span>}
                  {p?.isAvailable === false && (
                    <span className="ml-2 text-xs text-muted">(no disponible: no se mostrará)</span>
                  )}
                </span>
                <span className="flex gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={index === 0}
                    aria-label={`Subir ${name}`}
                    onClick={() => move(index, index - 1)}
                  >
                    Subir
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={index === ids.length - 1}
                    aria-label={`Bajar ${name}`}
                    onClick={() => move(index, index + 1)}
                  >
                    Bajar
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={`Quitar ${name}`}
                    onClick={() => onChange(ids.filter((x) => x !== id))}
                  >
                    Quitar
                  </Button>
                </span>
              </li>
            );
          })}
        </ol>
      )}

      <div role="search" aria-label="Buscar productos para ligar" className="flex flex-col gap-2">
        <div className="flex flex-wrap items-end gap-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={searchId} className="text-sm">
              Buscar producto
            </label>
            <Input
              id={searchId}
              type="search"
              value={draft}
              disabled={full}
              placeholder={full ? `Máximo ${MAX_PRODUCTS}` : 'Nombre o SKU'}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={onKeyDown}
              className="w-56"
            />
          </div>
          <Button
            type="button"
            variant="secondary"
            disabled={full || !draft.trim()}
            onClick={search}
          >
            Buscar
          </Button>
        </div>
        {q && results.isPending && (
          <p role="status" className="text-sm text-muted">
            Buscando…
          </p>
        )}
        {q && results.isError && (
          <p role="alert" className="text-sm text-destructive">
            No se pudo buscar. Inténtalo de nuevo.
          </p>
        )}
        {q && results.data && (
          <ul aria-label="Resultados de la búsqueda" className="flex flex-col gap-1">
            {results.data.data.length === 0 && (
              <li className="text-sm text-muted">Sin resultados para «{q}».</li>
            )}
            {results.data.data.map((p) => {
              const already = p.id ? ids.includes(p.id) : true;
              return (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-2 border border-line px-3 py-1 text-sm"
                >
                  <span>
                    {p.name} <span className="text-xs text-muted">SKU {p.sku}</span>
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={already || full}
                    aria-label={already ? `${p.name} ya está ligado` : `Ligar ${p.name}`}
                    onClick={() => {
                      if (!p.id) return;
                      onLearn({
                        id: p.id,
                        name: p.name ?? '',
                        sku: p.sku,
                        isAvailable: p.isAvailable,
                      });
                      onChange([...ids, p.id]);
                    }}
                  >
                    {already ? 'Ligado' : 'Ligar'}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
