import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';

import { postsQuery, tagsQuery } from '~/api/queries/blog';
import { PostCard } from '~/components/blog/PostCard';
import { CardGridSkeleton, EmptyState, ErrorState } from '~/components/common/states';
import { PageHeader } from '~/components/common/PageHeader';
import { Pagination } from '~/components/common/Pagination';
import { PublicLayout } from '~/components/layout/PublicLayout';
import { buildBlogParams, parseBlogFilters, toSearch } from '~/lib/filters';
import { buildMeta } from '~/lib/seo';
import { cn } from '~/lib/utils';

export function meta() {
  return buildMeta({
    title: 'Blog',
    description: 'Consejos, rutinas y novedades de cuidado personal por el equipo de Bioaqua.',
    path: '/blog',
  });
}

const chip = 'inline-flex min-h-10 items-center border px-4 text-sm';

export default function Blog() {
  const [searchParams] = useSearchParams();
  const filters = useMemo(() => parseBlogFilters(searchParams), [searchParams]);
  const tags = useQuery(tagsQuery());
  const posts = useQuery(postsQuery(filters));
  const items = posts.data?.data ?? [];
  const meta = posts.data?.meta;

  let status = '';
  if (posts.isPending) status = 'Cargando artículos…';
  else if (posts.isError) status = 'No se pudieron cargar los artículos.';
  else status = `${meta?.total ?? items.length} ${meta?.total === 1 ? 'artículo' : 'artículos'}`;

  return (
    <PublicLayout>
      <PageHeader eyebrow="Blog" title="Ideas para tu ritual">
        <p>Consejos y novedades de cuidado personal.</p>
      </PageHeader>

      <section aria-label="Etiquetas" className="mx-auto max-w-7xl px-6 lg:px-10">
        <ul className="flex flex-wrap gap-2 border-y border-line py-6">
          <li>
            <Link
              to="/blog"
              aria-current={!filters.tag ? 'true' : undefined}
              className={cn(
                chip,
                !filters.tag ? 'border-ink bg-ink text-background' : 'border-line',
              )}
            >
              Todos
            </Link>
          </li>
          {tags.data?.map((t) => (
            <li key={t.tag}>
              <Link
                to={`/blog${toSearch(buildBlogParams(filters, { tag: t.tag }))}`}
                aria-current={filters.tag === t.tag ? 'true' : undefined}
                className={cn(
                  chip,
                  filters.tag === t.tag ? 'border-ink bg-ink text-background' : 'border-line',
                )}
              >
                {t.tag}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Artículos" className="mx-auto max-w-7xl px-6 pt-8 pb-20 lg:px-10">
        <p role="status" aria-live="polite" className="mb-6 text-sm text-muted">
          {status}
        </p>
        <div aria-busy={posts.isFetching}>
          {posts.isPending ? (
            <CardGridSkeleton count={3} />
          ) : posts.isError ? (
            <ErrorState error={posts.error} onRetry={() => posts.refetch()} />
          ) : items.length === 0 ? (
            <EmptyState title="Aún no hay artículos">
              {filters.tag ? 'No hay artículos con esa etiqueta.' : 'Vuelve pronto.'}
            </EmptyState>
          ) : (
            <ul
              className={cn(
                'grid gap-6 sm:grid-cols-2 lg:grid-cols-3',
                posts.isPlaceholderData && 'opacity-60',
              )}
            >
              {items.map((p) => (
                <li key={p.slug}>
                  <PostCard post={p} />
                </li>
              ))}
            </ul>
          )}
        </div>
        {meta && (
          <Pagination
            page={meta.page}
            totalPages={meta.totalPages}
            hrefFor={(page) => `/blog${toSearch(buildBlogParams(filters, { page }))}`}
          />
        )}
      </section>
    </PublicLayout>
  );
}
