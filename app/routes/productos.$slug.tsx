import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';

import { createBuildApiClient } from '~/api/prerender.server';
import { fetchProduct, productQuery, type PublicProduct } from '~/api/queries/catalog';
import { ApiError } from '~/api/errors';
import { Breadcrumbs } from '~/components/common/Breadcrumbs';
import { NotFoundContent } from '~/components/common/NotFoundContent';
import { PublicLayout } from '~/components/layout/PublicLayout';
import { JsonLd } from '~/components/seo/JsonLd';
import { Button } from '~/components/ui/button';
import { PRERENDER_PLACEHOLDER } from '~/lib/prerender';
import { breadcrumbLd, buildMeta, productLd, stripHtml } from '~/lib/seo';

import type { Route } from './+types/productos.$slug';

type LoaderData = { product: PublicProduct | null };

/**
 * Solo corre en el build, al prerenderizar (ssr:false). Nunca falla: si la API no responde
 * devuelve `null` y la página obtiene el producto en el cliente.
 */
export async function loader({ params }: Route.LoaderArgs): Promise<LoaderData> {
  if (params.slug === PRERENDER_PLACEHOLDER) return { product: null };
  try {
    return { product: await fetchProduct(params.slug, createBuildApiClient()) };
  } catch (error) {
    console.warn(`[prerender] /productos/${params.slug}: ${(error as Error).message}`);
    return { product: null };
  }
}

/**
 * En el navegador no existe el `.data` del loader (hosting estático): este clientLoader
 * evita pedirlo y obtiene el producto desde la API para el `meta`. Si falla, el componente
 * reintenta con TanStack Query y muestra el 404/error correspondiente.
 */
export async function clientLoader({ params }: Route.ClientLoaderArgs): Promise<LoaderData> {
  try {
    return { product: await fetchProduct(params.slug) };
  } catch {
    return { product: null };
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
  const product = (data as LoaderData | undefined)?.product;
  if (!product) {
    return buildMeta({
      title: 'Producto',
      description: 'Detalle de producto Bioaqua.',
      path: `/productos/${params.slug}`,
    });
  }
  return buildMeta({
    title: product.name ?? 'Producto',
    description: product.shortDescription ?? product.benefits ?? `${product.name} de Bioaqua.`,
    path: `/productos/${product.slug}`,
    image: product.images?.[0]?.url,
    type: 'product',
  });
}

const humanize = (slug: string) => slug.replace(/-/g, ' ');

const SECTIONS = [
  ['benefits', 'Beneficios'],
  ['usageInstructions', 'Modo de uso'],
  ['activeIngredients', 'Ingredientes activos'],
] as const;

export default function ProductDetail({ loaderData, params }: Route.ComponentProps) {
  const initial = (loaderData as LoaderData | undefined)?.product ?? undefined;
  const query = useQuery({ ...productQuery(params.slug), initialData: initial });
  const product = query.data;

  if (query.isError && query.error instanceof ApiError && query.error.status === 404) {
    return (
      <PublicLayout>
        <NotFoundContent
          title="Producto no encontrado"
          message="Este producto no existe o ya no está disponible este mes."
          backTo="/productos"
          backLabel="Ver el catálogo"
        />
      </PublicLayout>
    );
  }
  if (query.isError) {
    return (
      <PublicLayout>
        <div role="alert" className="mx-auto max-w-7xl px-6 py-24 lg:px-10">
          <h1 className="text-4xl">No pudimos cargar el producto</h1>
          <p className="mt-4 text-muted">{query.error.message}</p>
          <Button type="button" className="mt-6" onClick={() => query.refetch()}>
            Reintentar
          </Button>
        </div>
      </PublicLayout>
    );
  }
  if (!product) {
    return (
      <PublicLayout>
        <div aria-busy="true" className="mx-auto max-w-7xl px-6 py-16 lg:px-10">
          <p className="sr-only" role="status">
            Cargando producto…
          </p>
          <div aria-hidden="true" className="grid gap-10 md:grid-cols-2">
            <div className="skeleton aspect-4/3" />
            <div className="flex flex-col gap-4">
              <div className="skeleton h-4 w-1/4" />
              <div className="skeleton h-12 w-3/4" />
              <div className="skeleton h-4 w-full" />
            </div>
          </div>
        </div>
      </PublicLayout>
    );
  }

  const images = product.images ?? [];
  const path = `/productos/${product.slug}`;
  const crumbs = [
    { name: 'Inicio', path: '/' },
    { name: 'Productos', path: '/productos' },
    { name: product.name ?? '', path },
  ];

  return (
    <PublicLayout>
      <JsonLd
        data={[
          productLd({
            slug: product.slug ?? '',
            name: product.name ?? '',
            description:
              product.shortDescription ?? (product.benefits ? stripHtml(product.benefits) : null),
            sku: product.sku,
            brandLine: product.line?.name,
            images: images.map((i) => i.url).filter((u): u is string => Boolean(u)),
          }),
          breadcrumbLd(crumbs),
        ]}
      />
      <article className="mx-auto max-w-7xl px-6 py-10 lg:px-10 lg:py-14">
        <Breadcrumbs
          items={[
            { name: 'Inicio', to: '/' },
            { name: 'Productos', to: '/productos' },
            { name: product.name ?? '' },
          ]}
        />
        <div className="mt-8 grid gap-10 md:grid-cols-2 lg:gap-16">
          <div className="flex flex-col gap-3">
            <div className="aspect-4/3 w-full bg-linear-to-br from-[#e8dfcf] to-[#c9b48f]">
              {images[0]?.url && (
                <img
                  src={images[0].url}
                  alt={images[0].alt || product.name || ''}
                  className="size-full object-cover"
                />
              )}
            </div>
            {images.length > 1 && (
              <ul className="grid grid-cols-4 gap-3">
                {images.slice(1, 5).map((img) => (
                  <li key={img.key ?? img.url} className="aspect-square bg-line">
                    {img.url && (
                      <img
                        src={img.url}
                        alt={img.alt || product.name || ''}
                        loading="lazy"
                        className="size-full object-cover"
                      />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-col gap-5">
            {product.line?.name && (
              <p className="eyebrow text-muted">
                <Link
                  to={`/productos?linea=${encodeURIComponent(product.line.slug ?? '')}`}
                  className="underline-offset-4 hover:underline"
                >
                  {product.line.name}
                </Link>
              </p>
            )}
            <h1 className="text-5xl sm:text-6xl">{product.name}</h1>
            <p className="text-sm text-muted">Disponible este mes</p>
            {product.shortDescription && (
              <p className="text-lg leading-relaxed">{product.shortDescription}</p>
            )}
            {product.needs && product.needs.length > 0 && (
              <ul aria-label="Necesidades" className="flex flex-wrap gap-2">
                {product.needs.map((n) => (
                  <li key={n}>
                    <Link
                      to={`/productos?necesidad=${encodeURIComponent(n)}`}
                      className="inline-flex min-h-9 items-center border border-line px-3 text-sm hover:border-ink"
                    >
                      {humanize(n)}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {SECTIONS.map(([key, label]) =>
              product[key] ? (
                <section key={key} aria-labelledby={`sec-${key}`}>
                  <h2 id={`sec-${key}`} className="text-2xl">
                    {label}
                  </h2>
                  <p className="mt-2 leading-relaxed whitespace-pre-line">{product[key]}</p>
                </section>
              ) : null,
            )}
            {product.sku && <p className="text-sm text-muted">Código: {product.sku}</p>}
            <div className="mt-2 flex flex-wrap gap-3">
              <Button asChild>
                <Link to="/distribuidores">Encontrar un distribuidor</Link>
              </Button>
              <Button asChild variant="secondary">
                <Link to="/productos">Volver al catálogo</Link>
              </Button>
            </div>
          </div>
        </div>
      </article>
    </PublicLayout>
  );
}
