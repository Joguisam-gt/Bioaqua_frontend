import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';

import { leadsQuery, sellersQuery, type LeadSummary } from '~/api/queries/admin/crm';
import { useAuth } from '~/auth/AuthProvider';
import { AdminPageHeader } from '~/components/admin/AdminPageHeader';
import { DataTable, type Column } from '~/components/admin/DataTable';
import { ListSearch } from '~/components/admin/ListSearch';
import { EmptyState, ErrorState, LoadingBlock } from '~/components/common/states';
import { Pagination } from '~/components/common/Pagination';
import { buttonVariants } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Select } from '~/components/ui/select';
import { buildLeadParams, parseLeadFilters } from '~/lib/adminFilters';
import { formatDate } from '~/lib/format';
import { ALL_STAGES, STAGE_LABELS } from '~/lib/funnel';

import { ExportCsvButton } from './ExportCsvButton';
import { CrmSubNav, StageBadge, TypeBadge } from './shared';

function FilterSelect({
  id,
  label,
  value,
  onChange,
  className = 'w-44',
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm">
        {label}
      </label>
      <Select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={className}>
        {children}
      </Select>
    </div>
  );
}

export function LeadsPage() {
  const { hasPermission } = useAuth();
  const isAdmin = hasPermission('crm:reassign');
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = parseLeadFilters(searchParams);
  // VENTAS solo ve su cartera: el filtro de vendedor no existe para ese rol.
  const effective = isAdmin ? filters : { ...filters, assignedTo: undefined };
  const list = useQuery(leadsQuery(effective));
  const sellers = useQuery({ ...sellersQuery(), enabled: isAdmin });
  const update = (patch: Parameters<typeof buildLeadParams>[1]) =>
    setSearchParams(buildLeadParams(filters, patch));
  const exportFilters = { ...effective, page: undefined };

  const columns: Column<LeadSummary>[] = [
    {
      key: 'name',
      header: 'Prospecto',
      sortValue: (l) => l.fullName ?? '',
      cell: (l) => (
        <>
          <Link
            to={`/admin/leads/${l.id}`}
            className="font-medium underline-offset-4 hover:underline"
          >
            {l.fullName}
          </Link>
          <span className="block text-muted">{l.companyName ?? l.email}</span>
        </>
      ),
    },
    { key: 'type', header: 'Tipo', cell: (l) => <TypeBadge type={l.type} /> },
    {
      key: 'stage',
      header: 'Etapa',
      sortValue: (l) => l.stage ?? '',
      cell: (l) =>
        l.type === 'CLIENTE' ? (
          <span>{l.isAttended ? 'Atendido' : 'Pendiente de atender'}</span>
        ) : (
          <StageBadge stage={l.stage} />
        ),
    },
    {
      key: 'place',
      header: 'Ubicación',
      cell: (l) => [l.municipality, l.department].filter(Boolean).join(', ') || '—',
    },
    {
      key: 'seller',
      header: 'Vendedor',
      sortValue: (l) => l.assignedToName ?? '',
      cell: (l) => l.assignedToName ?? <span className="text-muted">Sin asignar</span>,
    },
    {
      key: 'created',
      header: 'Creado',
      sortValue: (l) => l.createdAt ?? '',
      cell: (l) => formatDate(l.createdAt),
    },
    {
      key: 'actions',
      header: <span className="sr-only">Acciones</span>,
      cell: (l) => (
        <Link
          to={`/admin/leads/${l.id}`}
          className={buttonVariants({ variant: 'secondary', size: 'sm' })}
        >
          Ver ficha <span className="sr-only">de {l.fullName}</span>
        </Link>
      ),
    },
  ];

  return (
    <section aria-labelledby="titulo-seccion">
      <AdminPageHeader
        eyebrow="CRM de ventas"
        title="Leads"
        description={
          isAdmin
            ? 'Todos los prospectos: distribuidores y contactos de clientes.'
            : 'Tu cartera de prospectos: distribuidores y contactos de clientes.'
        }
        actions={<ExportCsvButton filters={exportFilters} />}
      />
      <CrmSubNav />

      <div className="mt-6 flex flex-wrap items-end gap-4">
        <ListSearch
          label="Buscar prospecto"
          value={filters.q}
          onSearch={(q) => update({ q })}
          placeholder="Nombre, correo o empresa"
        />
        <FilterSelect
          id="filtro-tipo"
          label="Tipo"
          value={filters.type ?? ''}
          onChange={(v) =>
            update({ type: (v || undefined) as typeof filters.type, ...(v === 'CLIENTE' ? { stage: undefined } : {}) })
          }
        >
          <option value="">Todos</option>
          <option value="DISTRIBUIDOR">Distribuidores</option>
          <option value="CLIENTE">Clientes</option>
        </FilterSelect>
        <FilterSelect
          id="filtro-etapa"
          label="Etapa"
          value={filters.stage ?? ''}
          onChange={(v) => update({ stage: (v || undefined) as typeof filters.stage })}
        >
          <option value="">Todas</option>
          {ALL_STAGES.map((s) => (
            <option key={s} value={s}>
              {STAGE_LABELS[s]}
            </option>
          ))}
        </FilterSelect>
        {isAdmin && (
          <FilterSelect
            id="filtro-vendedor"
            label="Vendedor"
            value={filters.assignedTo ?? ''}
            onChange={(v) => update({ assignedTo: v || undefined })}
            className="w-52"
          >
            <option value="">Todos</option>
            <option value="unassigned">Sin asignar</option>
            {sellers.data?.map((u) => (
              <option key={u.id} value={u.id}>
                {u.fullName}
              </option>
            ))}
          </FilterSelect>
        )}
        <FilterSelect
          id="filtro-atendido"
          label="Atención (clientes)"
          value={filters.attended ?? ''}
          onChange={(v) => update({ attended: (v || undefined) as typeof filters.attended })}
          className="w-48"
        >
          <option value="">Todos</option>
          <option value="false">Pendientes</option>
          <option value="true">Atendidos</option>
        </FilterSelect>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="filtro-desde" className="text-sm">
            Creado desde
          </label>
          <Input
            id="filtro-desde"
            type="date"
            value={filters.from ?? ''}
            onChange={(e) => update({ from: e.target.value || undefined })}
            className="w-44"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="filtro-hasta" className="text-sm">
            Creado hasta
          </label>
          <Input
            id="filtro-hasta"
            type="date"
            value={filters.to ?? ''}
            onChange={(e) => update({ to: e.target.value || undefined })}
            className="w-44"
          />
        </div>
      </div>

      <div className="mt-6">
        {list.isPending ? (
          <LoadingBlock label="Cargando prospectos…" />
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={() => void list.refetch()} />
        ) : list.data.data.length === 0 ? (
          <EmptyState title="No hay prospectos con estos filtros">
            Prueba quitar algún filtro. Los prospectos llegan desde los formularios públicos.
          </EmptyState>
        ) : (
          <>
            <DataTable
              caption={`Prospectos (${list.data.meta.total} en total)`}
              columns={columns}
              rows={list.data.data}
              getRowId={(l) => l.id ?? ''}
              busy={list.isPlaceholderData}
            />
            <Pagination
              page={list.data.meta.page}
              totalPages={list.data.meta.totalPages}
              hrefFor={(page) => `?${buildLeadParams(filters, { page })}`}
            />
          </>
        )}
      </div>
    </section>
  );
}
