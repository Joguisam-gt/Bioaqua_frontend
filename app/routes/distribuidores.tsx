import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';

import { departmentsQuery, distributorsQuery } from '~/api/queries/distributors';
import { CardGridSkeleton, EmptyState, ErrorState } from '~/components/common/states';
import { PageHeader } from '~/components/common/PageHeader';
import { Pagination } from '~/components/common/Pagination';
import { DistributorCard } from '~/components/distributors/DistributorCard';
import { PublicLayout } from '~/components/layout/PublicLayout';
import { Button } from '~/components/ui/button';
import { Label } from '~/components/ui/label';
import { Select } from '~/components/ui/select';
import { buildDistributorParams, parseDistributorFilters, toSearch } from '~/lib/filters';
import { buildMeta } from '~/lib/seo';
import { cn } from '~/lib/utils';

export function meta() {
  return buildMeta({
    title: 'Distribuidores autorizados',
    description:
      'Encuentra un distribuidor autorizado de Bioaqua en tu departamento en Guatemala: teléfono y WhatsApp.',
    path: '/distribuidores',
  });
}

export default function Distribuidores() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => parseDistributorFilters(searchParams), [searchParams]);
  const departments = useQuery(departmentsQuery());
  const list = useQuery(distributorsQuery(filters));
  const items = list.data?.data ?? [];
  const meta = list.data?.meta;

  let status = '';
  if (list.isPending) status = 'Cargando distribuidores…';
  else if (list.isError) status = 'No se pudieron cargar los distribuidores.';
  else
    status = `${meta?.total ?? items.length} ${meta?.total === 1 ? 'distribuidor' : 'distribuidores'}`;

  return (
    <PublicLayout>
      <PageHeader eyebrow="Red autorizada" title="Distribuidores">
        <p>Encuentra dónde comprar Bioaqua cerca de ti.</p>
      </PageHeader>

      <section aria-label="Filtros" className="mx-auto max-w-7xl px-6 lg:px-10">
        <div className="flex flex-wrap items-end gap-4 border-y border-line py-6">
          <div className="flex w-full flex-col gap-2 sm:w-72">
            <Label htmlFor="filtro-departamento">Departamento</Label>
            <Select
              id="filtro-departamento"
              value={filters.department ?? ''}
              onChange={(e) =>
                setSearchParams(
                  buildDistributorParams(filters, { department: e.target.value || undefined }),
                )
              }
            >
              <option value="">Todos los departamentos</option>
              {departments.data?.map((d) => (
                <option key={d.department} value={d.department}>
                  {d.department} ({d.total})
                </option>
              ))}
              {filters.department &&
                !departments.data?.some((d) => d.department === filters.department) && (
                  <option value={filters.department}>{filters.department}</option>
                )}
            </Select>
          </div>
          {filters.department && (
            <Button asChild variant="link" className="h-11">
              <Link to="/distribuidores">Limpiar filtro</Link>
            </Button>
          )}
        </div>
      </section>

      <section aria-label="Resultados" className="mx-auto max-w-7xl px-6 pt-8 pb-16 lg:px-10">
        <p role="status" aria-live="polite" className="mb-6 text-sm text-muted">
          {status}
        </p>
        <div aria-busy={list.isFetching}>
          {list.isPending ? (
            <CardGridSkeleton count={6} />
          ) : list.isError ? (
            <ErrorState error={list.error} onRetry={() => list.refetch()} />
          ) : items.length === 0 ? (
            <EmptyState title="Sin distribuidores en esta zona">
              Prueba con otro departamento o escríbenos desde la página de contacto.
            </EmptyState>
          ) : (
            <ul
              className={cn(
                'grid gap-6 sm:grid-cols-2 lg:grid-cols-3',
                list.isPlaceholderData && 'opacity-60',
              )}
            >
              {items.map((d) => (
                <li key={d.id}>
                  <DistributorCard distributor={d} />
                </li>
              ))}
            </ul>
          )}
        </div>
        {meta && (
          <Pagination
            page={meta.page}
            totalPages={meta.totalPages}
            hrefFor={(page) =>
              `/distribuidores${toSearch(buildDistributorParams(filters, { page }))}`
            }
          />
        )}
      </section>

      <section aria-labelledby="unirse" className="dark-surface">
        <div className="mx-auto flex max-w-7xl flex-col items-start gap-5 px-6 py-14 lg:px-10">
          <h2 id="unirse" className="text-4xl">
            ¿Quieres vender Bioaqua?
          </h2>
          <p className="max-w-lg text-ink-muted">Únete a la red de distribuidores autorizados.</p>
          <Button asChild variant="accent" size="lg">
            <Link to="/distribuidores/unirse">Quiero ser distribuidor</Link>
          </Button>
        </div>
      </section>
    </PublicLayout>
  );
}
