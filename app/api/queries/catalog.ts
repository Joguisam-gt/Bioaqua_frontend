import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import { api } from '~/api/client';
import { unwrap, unwrapPaginated, type Paginated } from '~/api/errors';
import type { components } from '~/api/schema';
import type { CatalogFilters } from '~/lib/filters';

export type PublicProduct = components['schemas']['Product'];
export type PublicLine = components['schemas']['PublicLine'];

export const PRODUCTS_PAGE_SIZE = 12;

/** Cliente inyectable (el loader de build usa otro `baseUrl`). */
type Api = typeof api;

export async function fetchLines(client: Api = api): Promise<PublicLine[]> {
  return unwrap<PublicLine[]>(await client.GET('/api/v1/catalog/lines'));
}

export async function fetchNeeds(client: Api = api): Promise<string[]> {
  return unwrap<string[]>(await client.GET('/api/v1/catalog/needs'));
}

export async function fetchProducts(
  filters: Partial<CatalogFilters> & { limit?: number },
  client: Api = api,
): Promise<Paginated<PublicProduct>> {
  return unwrapPaginated<PublicProduct>(
    await client.GET('/api/v1/catalog/products', {
      params: {
        query: {
          line: filters.line,
          need: filters.need,
          q: filters.q,
          page: filters.page ?? 1,
          limit: filters.limit ?? PRODUCTS_PAGE_SIZE,
        },
      },
    }),
  );
}

export async function fetchProduct(slug: string, client: Api = api): Promise<PublicProduct> {
  return unwrap<PublicProduct>(
    await client.GET('/api/v1/catalog/products/{slug}', { params: { path: { slug } } }),
  );
}

export const catalogKeys = {
  all: ['catalog'] as const,
  lines: () => [...catalogKeys.all, 'lines'] as const,
  needs: () => [...catalogKeys.all, 'needs'] as const,
  products: (filters: object) => [...catalogKeys.all, 'products', filters] as const,
  product: (slug: string) => [...catalogKeys.all, 'product', slug] as const,
};

export const linesQuery = () =>
  queryOptions({ queryKey: catalogKeys.lines(), queryFn: () => fetchLines() });

export const needsQuery = () =>
  queryOptions({ queryKey: catalogKeys.needs(), queryFn: () => fetchNeeds() });

export const productsQuery = (filters: Partial<CatalogFilters> & { limit?: number }) =>
  queryOptions({
    queryKey: catalogKeys.products(filters),
    queryFn: () => fetchProducts(filters),
    placeholderData: keepPreviousData,
  });

export const productQuery = (slug: string) =>
  queryOptions({ queryKey: catalogKeys.product(slug), queryFn: () => fetchProduct(slug) });
