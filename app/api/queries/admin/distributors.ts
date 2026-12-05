import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import { api } from '~/api/client';
import { unwrap, unwrapPaginated, type Paginated } from '~/api/errors';
import type { components } from '~/api/schema';
import type { DistributorUpdateBody } from '~/lib/schemas/distributors';

export type AdminDistributor = components['schemas']['AdminDistributor'];

export type DistributorAdminFilters = {
  q?: string;
  department?: string;
  visible?: 'true' | 'false';
  page: number;
};

export const adminDistributorKeys = {
  all: ['admin', 'distributors'] as const,
  list: (filters: object) => [...adminDistributorKeys.all, 'list', filters] as const,
  listAll: () => [...adminDistributorKeys.all, 'list'] as const,
  one: (id: string) => [...adminDistributorKeys.all, 'one', id] as const,
};

export async function fetchAdminDistributors(
  filters: DistributorAdminFilters & { limit?: number },
): Promise<Paginated<AdminDistributor>> {
  return unwrapPaginated<AdminDistributor>(
    await api.GET('/api/v1/distributors/admin', {
      params: {
        query: {
          q: filters.q,
          department: filters.department,
          visible: filters.visible,
          page: filters.page,
          limit: filters.limit ?? 20,
        },
      },
    }),
  );
}

export async function fetchAdminDistributor(id: string): Promise<AdminDistributor> {
  return unwrap<AdminDistributor>(
    await api.GET('/api/v1/distributors/admin/{id}', { params: { path: { id } } }),
  );
}

export const adminDistributorsQuery = (filters: DistributorAdminFilters) =>
  queryOptions({
    queryKey: adminDistributorKeys.list(filters),
    queryFn: () => fetchAdminDistributors(filters),
    placeholderData: keepPreviousData,
  });

export const adminDistributorQuery = (id: string) =>
  queryOptions({
    queryKey: adminDistributorKeys.one(id),
    queryFn: () => fetchAdminDistributor(id),
  });

export async function updateDistributor(
  id: string,
  body: DistributorUpdateBody,
): Promise<AdminDistributor> {
  return unwrap<AdminDistributor>(
    await api.PATCH('/api/v1/distributors/admin/{id}', { params: { path: { id } }, body }),
  );
}

export async function setDistributorVisibility(
  id: string,
  isVisible: boolean,
): Promise<AdminDistributor> {
  return unwrap<AdminDistributor>(
    await api.PATCH('/api/v1/distributors/admin/{id}/visibility', {
      params: { path: { id } },
      body: { isVisible },
    }),
  );
}
