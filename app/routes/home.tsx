import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';

import { linesQuery, productsQuery } from '~/api/queries/catalog';
import { ProductListCard } from '~/components/catalog/ProductListCard';
import { CardGridSkeleton, ErrorState } from '~/components/common/states';
import { PublicLayout } from '~/components/layout/PublicLayout';
import { JsonLd } from '~/components/seo/JsonLd';
import { Button } from '~/components/ui/button';
import { buildMeta, organizationLd } from '~/lib/seo';

export function meta() {
  return buildMeta({
    title: 'Bioaqua — El ritual diario, elevado',
    description:
      'Belleza con precisión. Descubre la colección Bioaqua y la red de distribuidores autorizados en Guatemala.',
    path: '/',
  });
}

const FEATURED_PRODUCTS = 3;
const FEATURED_LINES = 4;

export default function Home() {
  const lines = useQuery(linesQuery());
  const products = useQuery(productsQuery({ limit: FEATURED_PRODUCTS }));
  const featured = products.data?.data ?? [];

  return (
    <PublicLayout>
      <JsonLd data={organizationLd()} />
      <section className="mx-auto max-w-7xl px-6 py-16 lg:px-10 lg:py-28">
        <p className="eyebrow mb-5 text-muted">Colección de cuidado personal</p>
        <h1 className="max-w-3xl text-5xl sm:text-6xl lg:text-7xl">El ritual diario, elevado.</h1>
        <p className="mt-6 max-w-md text-lg leading-relaxed">
          Belleza con precisión. Descubre la colección y la red de distribuidores autorizados.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link to="/productos">Ver productos</Link>
          </Button>
          <Button asChild variant="secondary" size="lg">
            <Link to="/distribuidores/unirse">Quiero ser distribuidor</Link>
          </Button>
        </div>
      </section>

      {lines.data && lines.data.length > 0 && (
        <section aria-labelledby="lineas" className="mx-auto max-w-7xl px-6 pb-20 lg:px-10">
          <h2 id="lineas" className="mb-8 text-3xl sm:text-4xl">
            Nuestras líneas
          </h2>
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {lines.data.slice(0, FEATURED_LINES).map((l) => (
              <li key={l.slug} className="relative border border-line bg-surface p-6">
                <h3 className="font-display text-2xl leading-tight font-medium">
                  <Link
                    to={`/productos?linea=${encodeURIComponent(l.slug ?? '')}`}
                    className="after:absolute after:inset-0"
                  >
                    {l.name}
                  </Link>
                </h3>
                {l.description && <p className="mt-2 text-muted">{l.description}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="destacados" className="mx-auto max-w-7xl px-6 pb-20 lg:px-10">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <h2 id="destacados" className="text-3xl sm:text-4xl">
            Productos destacados
          </h2>
          <Button asChild variant="link">
            <Link to="/productos">Ver todo el catálogo</Link>
          </Button>
        </div>
        {products.isPending ? (
          <CardGridSkeleton count={FEATURED_PRODUCTS} />
        ) : products.isError ? (
          <ErrorState error={products.error} onRetry={() => products.refetch()} />
        ) : featured.length === 0 ? (
          <p className="text-muted">Pronto habrá productos disponibles.</p>
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((p) => (
              <li key={p.slug}>
                <ProductListCard product={p} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="distribuidores" className="dark-surface">
        <div className="mx-auto flex max-w-7xl flex-col items-start gap-6 px-6 py-16 lg:px-10 lg:py-24">
          <p className="eyebrow text-accent">Red de distribuidores</p>
          <h2 id="distribuidores" className="max-w-2xl text-4xl sm:text-5xl">
            Lleva Bioaqua a tu negocio.
          </h2>
          <p className="max-w-lg text-lg text-ink-muted">
            Únete a la red de distribuidores autorizados y ofrece la colección a tus clientes.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild variant="accent" size="lg">
              <Link to="/distribuidores/unirse">Quiero ser distribuidor</Link>
            </Button>
            <Button asChild variant="accent-outline" size="lg">
              <Link to="/distribuidores">Ver distribuidores</Link>
            </Button>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="contacto"
        className="mx-auto max-w-7xl px-6 py-16 lg:px-10 lg:py-24"
      >
        <h2 id="contacto" className="text-3xl sm:text-4xl">
          ¿Tienes dudas?
        </h2>
        <p className="mt-4 max-w-md text-lg">Escríbenos y el equipo de Bioaqua te responderá.</p>
        <Button asChild variant="secondary" size="lg" className="mt-6">
          <Link to="/contacto">Contáctanos</Link>
        </Button>
      </section>
    </PublicLayout>
  );
}
