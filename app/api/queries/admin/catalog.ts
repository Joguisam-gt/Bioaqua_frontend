import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import { api } from '~/api/client';
import { unwrap, unwrapPaginated, type Paginated } from '~/api/errors';
import type { components } from '~/api/schema';
import type {
  LineCreateBody,
  LineUpdateBody,
  ProductCreateBody,
  ProductUpdateBody,
} from '~/lib/schemas/catalog';

export type AdminLine = components['schemas']['Line'];
export type AdminProduct = components['schemas']['AdminProduct'];

export const ADMIN_PAGE_SIZE = 20;

export type ProductAdminFilters = {
  q?: string;
  /** id de la línea */
  lineId?: string;
  available?: 'true' | 'false';
  page: number;
};

export const adminCatalogKeys = {
  all: ['admin', 'catalog'] as const,
  lines: () => [...adminCatalogKeys.all, 'lines'] as const,
  products: (filters: object) => [...adminCatalogKeys.all, 'products', filters] as const,
  productsAll: () => [...adminCatalogKeys.all, 'products'] as const,
  product: (id: string) => [...adminCatalogKeys.all, 'product', id] as const,
};

// ---- Lecturas

export async function fetchAdminLines(): Promise<AdminLine[]> {
  return unwrap<AdminLine[]>(await api.GET('/api/v1/catalog/admin/lines'));
}

export async function fetchAdminProducts(
  filters: ProductAdminFilters & { limit?: number },
): Promise<Paginated<AdminProduct>> {
  return unwrapPaginated<AdminProduct>(
    await api.GET('/api/v1/catalog/admin/products', {
      params: {
        query: {
          q: filters.q,
          lineId: filters.lineId,
          available: filters.available,
          page: filters.page,
          limit: filters.limit ?? ADMIN_PAGE_SIZE,
        },
      },
    }),
  );
}

export async function fetchAdminProduct(id: string): Promise<AdminProduct> {
  return unwrap<AdminProduct>(
    await api.GET('/api/v1/catalog/admin/products/{id}', { params: { path: { id } } }),
  );
}

export const adminLinesQuery = () =>
  queryOptions({ queryKey: adminCatalogKeys.lines(), queryFn: fetchAdminLines });

export const adminProductsQuery = (filters: ProductAdminFilters & { limit?: number }) =>
  queryOptions({
    queryKey: adminCatalogKeys.products(filters),
    queryFn: () => fetchAdminProducts(filters),
    placeholderData: keepPreviousData,
  });

export const adminProductQuery = (id: string) =>
  queryOptions({ queryKey: adminCatalogKeys.product(id), queryFn: () => fetchAdminProduct(id) });

// ---- Escrituras

export async function createLine(body: LineCreateBody): Promise<AdminLine> {
  return unwrap<AdminLine>(await api.POST('/api/v1/catalog/admin/lines', { body }));
}

export async function updateLine(id: string, body: LineUpdateBody): Promise<AdminLine> {
  return unwrap<AdminLine>(
    await api.PATCH('/api/v1/catalog/admin/lines/{id}', { params: { path: { id } }, body }),
  );
}

export async function createProduct(body: ProductCreateBody): Promise<AdminProduct> {
  return unwrap<AdminProduct>(await api.POST('/api/v1/catalog/admin/products', { body }));
}

export async function updateProduct(id: string, body: ProductUpdateBody): Promise<AdminProduct> {
  return unwrap<AdminProduct>(
    await api.PATCH('/api/v1/catalog/admin/products/{id}', { params: { path: { id } }, body }),
  );
}

export async function setProductAvailability(
  id: string,
  isAvailable: boolean,
): Promise<AdminProduct> {
  return unwrap<AdminProduct>(
    await api.PATCH('/api/v1/catalog/admin/products/{id}/availability', {
      params: { path: { id } },
      body: { isAvailable },
    }),
  );
}

export async function bulkSetAvailability(
  ids: readonly string[],
  isAvailable: boolean,
): Promise<{ updated?: number }> {
  return unwrap<{ updated?: number }>(
    await api.PATCH('/api/v1/catalog/admin/products/availability', {
      body: { items: ids.map((id) => ({ id, isAvailable })) },
    }),
  );
}
