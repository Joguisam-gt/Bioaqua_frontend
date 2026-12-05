import { useQuery } from '@tanstack/react-query';
import { useMemo, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';

import { linesQuery, needsQuery, productsQuery } from '~/api/queries/catalog';
import { ProductListCard } from '~/components/catalog/ProductListCard';
import { CardGridSkeleton, EmptyState, ErrorState } from '~/components/common/states';
import { PageHeader } from '~/components/common/PageHeader';
import { Pagination } from '~/components/common/Pagination';
import { PublicLayout } from '~/components/layout/PublicLayout';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Select } from '~/components/ui/select';
import { buildCatalogParams, parseCatalogFilters, toSearch } from '~/lib/filters';
import { buildMeta } from '~/lib/seo';

export function meta() {
  return buildMeta({
    title: 'Productos',
    description:
      'Explora el catálogo Bioaqua por línea y necesidad: cuidado personal con precisión, disponible este mes.',
    path: '/productos',
  });
}

const humanize = (slug: string) => slug.replace(/-/g, ' ');

export default function Productos() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => parseCatalogFilters(searchParams), [searchParams]);
  const lines = useQuery(linesQuery());
  const needs = useQuery(needsQuery());
  const products = useQuery(productsQuery(filters));

  const hasFilters = Boolean(filters.line || filters.need || filters.q);
  const items = products.data?.data ?? [];
  const meta = products.data?.meta;

  const update = (patch: Parameters<typeof buildCatalogParams>[1]) =>
    setSearchParams(buildCatalogParams(filters, patch));

  const onSearch = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get('q') ?? '').trim();
    update({ q: q || undefined });
  };

  let status = '';
  if (products.isPending) status = 'Cargando productos…';
  else if (products.isError) status = 'No se pudieron cargar los productos.';
  else status = `${meta?.total ?? items.length} ${meta?.total === 1 ? 'producto' : 'productos'}`;

  return (
    <PublicLayout>
      <PageHeader eyebrow="Catálogo" title="Productos">
        <p>Filtra por línea o necesidad. Solo se muestran los productos disponibles este mes.</p>
      </PageHeader>

      <section aria-label="Filtros" className="mx-auto max-w-7xl px-6 lg:px-10">
        <div className="grid gap-4 border-y border-line py-6 md:grid-cols-[1.4fr_1fr_1fr_auto] md:items-end">
          <form
            role="search"
            aria-label="Buscar productos"
            onSubmit={onSearch}
            className="flex flex-col gap-2"
          >
            <Label htmlFor="buscar">Buscar</Label>
            <div className="flex gap-2">
              <Input
                id="buscar"
                key={filters.q ?? ''}
                name="q"
                type="search"
                defaultValue={filters.q ?? ''}
                maxLength={100}
                placeholder="Nombre o ingrediente"
              />
              <Button type="submit" variant="secondary">
                Buscar
              </Button>
            </div>
          </form>
          <div className="flex flex-col gap-2">
            <Label htmlFor="filtro-linea">Línea</Label>
            <Select
              id="filtro-linea"
              value={filters.line ?? ''}
              onChange={(e) => update({ line: e.target.value || undefined })}
            >
              <option value="">Todas las líneas</option>
              {lines.data?.map((l) => (
                <option key={l.slug} value={l.slug}>
                  {l.name}
                </option>
              ))}
              {filters.line && !lines.data?.some((l) => l.slug === filters.line) && (
                <option value={filters.line}>{humanize(filters.line)}</option>
              )}
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="filtro-necesidad">Necesidad</Label>
            <Select
              id="filtro-necesidad"
              value={filters.need ?? ''}
              onChange={(e) => update({ need: e.target.value || undefined })}
            >
              <option value="">Todas las necesidades</option>
              {needs.data?.map((n) => (
                <option key={n} value={n}>
                  {humanize(n)}
                </option>
              ))}
              {filters.need && !needs.data?.includes(filters.need) && (
                <option value={filters.need}>{humanize(filters.need)}</option>
              )}
            </Select>
          </div>
          {hasFilters && (
            <Button asChild variant="link" className="h-11">
              <Link to="/productos">Limpiar filtros</Link>
            </Button>
          )}
        </div>
      </section>

      <section aria-label="Resultados" className="mx-auto max-w-7xl px-6 pt-8 pb-20 lg:px-10">
        <p role="status" aria-live="polite" className="mb-6 text-sm text-muted">
          {status}
        </p>
        <div aria-busy={products.isFetching}>
          {products.isPending ? (
            <CardGridSkeleton />
          ) : products.isError ? (
            <ErrorState error={products.error} onRetry={() => products.refetch()} />
          ) : items.length === 0 ? (
            <EmptyState title="No encontramos productos">
              {hasFilters
                ? 'Prueba con otra búsqueda o quita algún filtro.'
                : 'Pronto habrá productos disponibles.'}
            </EmptyState>
          ) : (
            <ul
              className={`grid gap-6 sm:grid-cols-2 lg:grid-cols-3 ${products.isPlaceholderData ? 'opacity-60' : ''}`}
            >
              {items.map((p) => (
                <li key={p.slug}>
                  <ProductListCard product={p} />
                </li>
              ))}
            </ul>
          )}
        </div>
        {meta && (
          <Pagination
            page={meta.page}
            totalPages={meta.totalPages}
            hrefFor={(page) => `/productos${toSearch(buildCatalogParams(filters, { page }))}`}
          />
        )}
      </section>
    </PublicLayout>
  );
}
