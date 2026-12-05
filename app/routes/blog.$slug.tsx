import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';

import { ApiError } from '~/api/errors';
import { createBuildApiClient } from '~/api/prerender.server';
import { fetchPost, postQuery, type Post } from '~/api/queries/blog';
import { ProductListCard } from '~/components/catalog/ProductListCard';
import { Breadcrumbs } from '~/components/common/Breadcrumbs';
import { NotFoundContent } from '~/components/common/NotFoundContent';
import { PublicLayout } from '~/components/layout/PublicLayout';
import { JsonLd } from '~/components/seo/JsonLd';
import { Button } from '~/components/ui/button';
import { formatDate } from '~/lib/format';
import { PRERENDER_PLACEHOLDER } from '~/lib/prerender';
import { blogPostingLd, breadcrumbLd, buildMeta } from '~/lib/seo';

import type { Route } from './+types/blog.$slug';

type LoaderData = { post: Post | null };

/** Solo corre en el build (prerender). Nunca falla: sin API devuelve `null` y se resuelve en el cliente. */
export async function loader({ params }: Route.LoaderArgs): Promise<LoaderData> {
  if (params.slug === PRERENDER_PLACEHOLDER) return { post: null };
  try {
    return { post: await fetchPost(params.slug, createBuildApiClient()) };
  } catch (error) {
    console.warn(`[prerender] /blog/${params.slug}: ${(error as Error).message}`);
    return { post: null };
  }
}

/** Evita pedir el `.data` del loader en el navegador (hosting estático); ver productos.$slug. */
export async function clientLoader({ params }: Route.ClientLoaderArgs): Promise<LoaderData> {
  try {
    return { post: await fetchPost(params.slug) };
  } catch {
    return { post: null };
  }
}

export function HydrateFallback() {
  return (
    <PublicLayout>
      <div aria-hidden="true" className="mx-auto max-w-7xl px-6 py-16 lg:px-10">
        <div className="skeleton h-10 w-1/2" />
      </div>
    </PublicLayout>
  );
}

export function meta({ data, params }: Route.MetaArgs) {
  const post = (data as LoaderData | undefined)?.post;
  if (!post) {
    return buildMeta({
      title: 'Artículo',
      description: 'Artículo del blog de Bioaqua.',
      path: `/blog/${params.slug}`,
      type: 'article',
    });
  }
  return buildMeta({
    title: post.title ?? 'Artículo',
    description: post.excerpt ?? `Artículo del blog de Bioaqua: ${post.title}`,
    path: `/blog/${post.slug}`,
    image: post.coverImageUrl,
    type: 'article',
  });
}

export default function BlogPostPage({ loaderData, params }: Route.ComponentProps) {
  const initial = (loaderData as LoaderData | undefined)?.post ?? undefined;
  const query = useQuery({ ...postQuery(params.slug), initialData: initial });
  const post = query.data;

  if (query.isError && query.error instanceof ApiError && query.error.status === 404) {
    return (
      <PublicLayout>
        <NotFoundContent
          title="Artículo no encontrado"
          message="Este artículo no existe o ya no está publicado."
          backTo="/blog"
          backLabel="Ir al blog"
        />
      </PublicLayout>
    );
  }
  if (query.isError) {
    return (
      <PublicLayout>
        <div role="alert" className="mx-auto max-w-7xl px-6 py-24 lg:px-10">
          <h1 className="text-4xl">No pudimos cargar el artículo</h1>
          <p className="mt-4 text-muted">{query.error.message}</p>
          <Button type="button" className="mt-6" onClick={() => query.refetch()}>
            Reintentar
          </Button>
        </div>
      </PublicLayout>
    );
  }
  if (!post) {
    return (
      <PublicLayout>
        <div aria-busy="true" className="mx-auto max-w-3xl px-6 py-16 lg:px-10">
          <p className="sr-only" role="status">
            Cargando artículo…
          </p>
          <div aria-hidden="true" className="flex flex-col gap-4">
            <div className="skeleton h-4 w-1/4" />
            <div className="skeleton h-12 w-3/4" />
            <div className="skeleton h-4 w-full" />
            <div className="skeleton h-4 w-5/6" />
          </div>
        </div>
      </PublicLayout>
    );
  }

  const path = `/blog/${post.slug}`;
  const products = post.products ?? [];

  return (
    <PublicLayout>
      <JsonLd
        data={[
          blogPostingLd({
            slug: post.slug ?? '',
            title: post.title ?? '',
            description: post.excerpt,
            image: post.coverImageUrl,
            publishedAt: post.publishedAt,
          }),
          breadcrumbLd([
            { name: 'Inicio', path: '/' },
            { name: 'Blog', path: '/blog' },
            { name: post.title ?? '', path },
          ]),
        ]}
      />
      <article className="mx-auto max-w-7xl px-6 py-10 lg:px-10 lg:py-14">
        <Breadcrumbs
          items={[
            { name: 'Inicio', to: '/' },
            { name: 'Blog', to: '/blog' },
            { name: post.title ?? '' },
          ]}
        />
        <header className="mt-8 max-w-3xl">
          <p className="eyebrow mb-4 text-muted">
            {[
              post.publishedAt ? formatDate(post.publishedAt) : null,
              post.readingMinutes ? `${post.readingMinutes} min de lectura` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <h1 className="text-5xl sm:text-6xl">{post.title}</h1>
          {post.tags && post.tags.length > 0 && (
            <ul aria-label="Etiquetas" className="mt-5 flex flex-wrap gap-2">
              {post.tags.map((t) => (
                <li key={t}>
                  <Link
                    to={`/blog?etiqueta=${encodeURIComponent(t)}`}
                    className="inline-flex min-h-9 items-center border border-line px-3 text-sm hover:border-ink"
                  >
                    {t}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </header>
        {post.coverImageUrl && (
          <img
            src={post.coverImageUrl}
            alt=""
            className="mt-8 aspect-16/9 w-full max-w-4xl object-cover"
          />
        )}
        {/*
          SEGURIDAD: `post.content` es HTML que el backend ya sanitiza al guardar el artículo
          (allowlist de etiquetas/atributos). Aquí se confía en esa sanitización del servidor y
          no se vuelve a sanitizar; no usar este patrón con HTML que no venga de la API.
        */}
        <div
          className="prose-bioaqua mt-10"
          dangerouslySetInnerHTML={{ __html: post.content ?? '' }}
        />
      </article>

      {products.length > 0 && (
        <section aria-labelledby="relacionados" className="mx-auto max-w-7xl px-6 pb-20 lg:px-10">
          <h2 id="relacionados" className="mb-8 text-3xl sm:text-4xl">
            Productos relacionados
          </h2>
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((p) => (
              <li key={p.slug}>
                <ProductListCard product={p} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </PublicLayout>
  );
}
