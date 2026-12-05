import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';

import { adminPostsQuery, type AdminPostSummary, type PostStatus } from '~/api/queries/admin/blog';
import { AdminPageHeader } from '~/components/admin/AdminPageHeader';
import { StatusBadge } from '~/components/admin/blog/StatusBadge';
import { DataTable, type Column } from '~/components/admin/DataTable';
import { ListSearch } from '~/components/admin/ListSearch';
import { EmptyState, ErrorState, LoadingBlock } from '~/components/common/states';
import { Pagination } from '~/components/common/Pagination';
import { buttonVariants } from '~/components/ui/button';
import { Select } from '~/components/ui/select';
import { buildPostParams, parsePostFilters } from '~/lib/adminFilters';
import { formatDate } from '~/lib/format';

export function BlogListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = parsePostFilters(searchParams);
  const posts = useQuery(adminPostsQuery(filters));
  const update = (patch: Parameters<typeof buildPostParams>[1]) =>
    setSearchParams(buildPostParams(filters, patch));

  const columns: Column<AdminPostSummary>[] = [
    {
      key: 'title',
      header: 'Título',
      sortValue: (p) => p.title ?? '',
      cell: (p) => (
        <>
          <Link
            to={`/admin/blog/${p.id}`}
            className="font-medium underline-offset-4 hover:underline"
          >
            {p.title}
          </Link>
          <span className="block text-xs text-muted">/blog/{p.slug}</span>
        </>
      ),
    },
    {
      key: 'status',
      header: 'Estado',
      sortValue: (p) => p.status ?? '',
      cell: (p) => <StatusBadge status={p.status} />,
    },
    {
      key: 'tags',
      header: 'Etiquetas',
      cell: (p) => (p.tags?.length ? p.tags.join(', ') : <span className="text-muted">—</span>),
    },
    {
      key: 'published',
      header: 'Publicado',
      sortValue: (p) => p.publishedAt ?? '',
      cell: (p) => formatDate(p.publishedAt) || <span className="text-muted">—</span>,
    },
    {
      key: 'updated',
      header: 'Actualizado',
      sortValue: (p) => p.updatedAt ?? '',
      cell: (p) => formatDate(p.updatedAt),
    },
  ];

  return (
    <section aria-labelledby="titulo-seccion">
      <AdminPageHeader
        eyebrow="Artículos"
        title="Blog"
        description="Todos los artículos, en borrador o publicados."
        actions={
          <Link to="/admin/blog/nuevo" className={buttonVariants()}>
            Nuevo artículo
          </Link>
        }
      />

      <div className="mt-8 flex flex-wrap items-end gap-4">
        <ListSearch
          label="Buscar artículo"
          value={filters.q}
          onSearch={(q) => update({ q })}
          placeholder="Título o texto"
        />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="filtro-estado" className="text-sm">
            Estado
          </label>
          <Select
            id="filtro-estado"
            value={filters.status ?? ''}
            onChange={(e) =>
              update({ status: (e.target.value || undefined) as PostStatus | undefined })
            }
            className="w-44"
          >
            <option value="">Todos</option>
            <option value="BORRADOR">Borrador</option>
            <option value="PUBLICADO">Publicado</option>
          </Select>
        </div>
      </div>

      <div className="mt-6">
        {posts.isPending ? (
          <LoadingBlock label="Cargando artículos…" />
        ) : posts.isError ? (
          <ErrorState error={posts.error} onRetry={() => void posts.refetch()} />
        ) : posts.data.data.length === 0 ? (
          <EmptyState title="No hay artículos con estos filtros">
            Cambia los filtros o escribe un artículo nuevo.
          </EmptyState>
        ) : (
          <>
            <DataTable
              caption={`Artículos (${posts.data.meta.total} en total)`}
              columns={columns}
              rows={posts.data.data}
              getRowId={(p) => p.id ?? ''}
              busy={posts.isPlaceholderData}
            />
            <Pagination
              page={posts.data.meta.page}
              totalPages={posts.data.meta.totalPages}
              hrefFor={(page) => `?${buildPostParams(filters, { page })}`}
            />
          </>
        )}
      </div>
    </section>
  );
}
