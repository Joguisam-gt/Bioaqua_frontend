import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import { api } from '~/api/client';
import { unwrap, unwrapPaginated, type Paginated } from '~/api/errors';
import type { components } from '~/api/schema';
import type { DistributorFilters } from '~/lib/filters';

export type PublicDistributor = components['schemas']['Distributor'];
export type DepartmentCount = { department?: string; total?: number };

export const DISTRIBUTORS_PAGE_SIZE = 12;

export async function fetchDistributors(
  filters: Partial<DistributorFilters>,
): Promise<Paginated<PublicDistributor>> {
  return unwrapPaginated<PublicDistributor>(
    await api.GET('/api/v1/distributors', {
      params: {
        query: {
          department: filters.department,
          page: filters.page ?? 1,
          limit: DISTRIBUTORS_PAGE_SIZE,
        },
      },
    }),
  );
}

export async function fetchDepartments(): Promise<DepartmentCount[]> {
  return unwrap<DepartmentCount[]>(await api.GET('/api/v1/distributors/departments'));
}

export const distributorKeys = {
  all: ['distributors'] as const,
  departments: () => [...distributorKeys.all, 'departments'] as const,
  list: (filters: object) => [...distributorKeys.all, 'list', filters] as const,
};

export const departmentsQuery = () =>
  queryOptions({ queryKey: distributorKeys.departments(), queryFn: fetchDepartments });

export const distributorsQuery = (filters: Partial<DistributorFilters>) =>
  queryOptions({
    queryKey: distributorKeys.list(filters),
    queryFn: () => fetchDistributors(filters),
    placeholderData: keepPreviousData,
  });
