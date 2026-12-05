import type { PublicProduct } from '~/api/queries/catalog';
import { ProductCard } from '~/components/catalog/ProductCard';

/**
 * Tarjeta de un producto público. `GET /catalog/products` solo devuelve productos
 * disponibles este mes, por lo que se muestran como "Disponible este mes".
 */
export function ProductListCard({ product }: { product: PublicProduct }) {
  const image = product.images?.[0];
  return (
    <ProductCard
      name={product.name ?? ''}
      lineName={product.line?.name ?? ''}
      presentation={product.shortDescription ?? undefined}
      imageUrl={image?.url}
      imageAlt={image?.alt}
      available
      href={`/productos/${product.slug}`}
    />
  );
}
