import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';

import { adminDistributorsQuery, type AdminDistributor } from '~/api/queries/admin/distributors';
import { AdminPageHeader } from '~/components/admin/AdminPageHeader';
import { DataTable, type Column } from '~/components/admin/DataTable';
import { useVisibility } from '~/components/admin/distributors/useVisibility';
import { ListSearch } from '~/components/admin/ListSearch';
import { EmptyState, ErrorState, LoadingBlock } from '~/components/common/states';
import { Pagination } from '~/components/common/Pagination';
import { Button, buttonVariants } from '~/components/ui/button';
import { Select } from '~/components/ui/select';
import { buildDistributorParams, parseDistributorFilters } from '~/lib/adminFilters';
import { DEPARTMENTS } from '~/lib/schemas/leads';
import { hasContact } from '~/lib/schemas/distributors';
import { cn } from '~/lib/utils';

export function VisibilityBadge({ visible }: { visible: boolean | undefined }) {
  return (
    <span
      className={cn(
        'inline-block border px-2 py-0.5 text-xs uppercase tracking-wide-nav',
        visible ? 'border-success text-success' : 'border-input text-muted',
      )}
    >
      {visible ? 'Visible' : 'Oculto'}
    </span>
  );
}

export function DistributorsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = parseDistributorFilters(searchParams);
  const list = useQuery(adminDistributorsQuery(filters));
  const visibility = useVisibility();
  const update = (patch: Parameters<typeof buildDistributorParams>[1]) =>
    setSearchParams(buildDistributorParams(filters, patch));

  const columns: Column<AdminDistributor>[] = [
    {
      key: 'name',
      header: 'Negocio',
      sortValue: (d) => d.businessName ?? '',
      cell: (d) => (
        <Link
          to={`/admin/distribuidores/${d.id}`}
          className="font-medium underline-offset-4 hover:underline"
        >
          {d.businessName}
        </Link>
      ),
    },
    {
      key: 'place',
      header: 'Ubicación',
      sortValue: (d) => `${d.department ?? ''} ${d.municipality ?? ''}`,
      cell: (d) => `${d.municipality}, ${d.department}`,
    },
    {
      key: 'contact',
      header: 'Contacto',
      cell: (d) =>
        hasContact(d) ? (
          <>
            {d.phone && <span className="block">Tel. {d.phone}</span>}
            {d.whatsapp && <span className="block">WhatsApp {d.whatsapp}</span>}
          </>
        ) : (
          <span className="text-destructive">Sin teléfono ni WhatsApp</span>
        ),
    },
    {
      key: 'visible',
      header: 'Directorio',
      sortValue: (d) => (d.isVisible ? 1 : 0),
      cell: (d) => <VisibilityBadge visible={d.isVisible} />,
    },
    {
      key: 'actions',
      header: <span className="sr-only">Acciones</span>,
      cell: (d) => (
        <div className="flex flex-wrap gap-2">
          <Link
            to={`/admin/distribuidores/${d.id}`}
            className={buttonVariants({ variant: 'secondary', size: 'sm' })}
          >
            Editar <span className="sr-only">{d.businessName}</span>
          </Link>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={visibility.pending}
            onClick={() => d.id && visibility.setVisible(d.id, !d.isVisible)}
          >
            {d.isVisible ? 'Ocultar' : 'Publicar'} <span className="sr-only">{d.businessName}</span>
          </Button>
        </div>
      ),
    },
  ];

  return (
    <section aria-labelledby="titulo-seccion">
      <AdminPageHeader
        eyebrow="Directorio"
        title="Distribuidores"
        description="Fichas del directorio público, también las ocultas. Las fichas nuevas nacen ocultas hasta que las revises."
      />

      <div className="mt-8 flex flex-wrap items-end gap-4">
        <ListSearch
          label="Buscar distribuidor"
          value={filters.q}
          onSearch={(q) => update({ q })}
          placeholder="Nombre del negocio"
        />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="filtro-departamento" className="text-sm">
            Departamento
          </label>
          <Select
            id="filtro-departamento"
            value={filters.department ?? ''}
            onChange={(e) => update({ department: e.target.value || undefined })}
            className="w-52"
          >
            <option value="">Todos</option>
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="filtro-visible" className="text-sm">
            Visibilidad
          </label>
          <Select
            id="filtro-visible"
            value={filters.visible ?? ''}
            onChange={(e) =>
              update({ visible: (e.target.value || undefined) as 'true' | 'false' | undefined })
            }
            className="w-44"
          >
            <option value="">Todas</option>
            <option value="true">Visibles</option>
            <option value="false">Ocultas</option>
          </Select>
        </div>
      </div>

      <div role="alert" className="mt-4">
        {visibility.blockedMessage && (
          <p className="border-2 border-destructive p-3 text-sm text-destructive">
            {visibility.blockedMessage}
          </p>
        )}
      </div>

      <div className="mt-6">
        {list.isPending ? (
          <LoadingBlock label="Cargando distribuidores…" />
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={() => void list.refetch()} />
        ) : list.data.data.length === 0 ? (
          <EmptyState title="No hay fichas con estos filtros">
            Las fichas se crean solas cuando ventas aprueba un distribuidor.
          </EmptyState>
        ) : (
          <>
            <DataTable
              caption={`Distribuidores (${list.data.meta.total} en total)`}
              columns={columns}
              rows={list.data.data}
              getRowId={(d) => d.id ?? ''}
              busy={list.isPlaceholderData}
            />
            <Pagination
              page={list.data.meta.page}
              totalPages={list.data.meta.totalPages}
              hrefFor={(page) => `?${buildDistributorParams(filters, { page })}`}
            />
          </>
        )}
      </div>
    </section>
  );
}
