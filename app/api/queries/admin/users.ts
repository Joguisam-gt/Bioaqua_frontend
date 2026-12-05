import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import { api } from '~/api/client';
import { ApiError, unwrap, unwrapPaginated, type Paginated } from '~/api/errors';
import type { components } from '~/api/schema';
import type { CreateUserValues } from '~/lib/schemas/users';

export type AdminUser = components['schemas']['User'];
export type UserRole = components['schemas']['Role'];
export type UserStatus = 'active' | 'suspended';

/** Filtros del listado (viven en la URL: ver `lib/adminFilters.ts`). La API no tiene búsqueda por texto. */
export type UserFilters = { role?: UserRole; status?: UserStatus; page: number };

/**
 * Claves de usuarios. `sellers` (selector de vendedores del CRM, `GET /users?status=active`) cuelga
 * de `all`: cualquier mutación de usuarios lo invalida junto con el listado.
 */
export const userKeys = {
  all: ['admin', 'users'] as const,
  list: (filters: object) => [...userKeys.all, 'list', filters] as const,
  sellers: () => [...userKeys.all, 'sellers'] as const,
};

export async function fetchUsers(filters: UserFilters, limit = 20): Promise<Paginated<AdminUser>> {
  return unwrapPaginated<AdminUser>(
    await api.GET('/api/v1/users', {
      params: { query: { role: filters.role, status: filters.status, page: filters.page, limit } },
    }),
  );
}

export const usersQuery = (filters: UserFilters) =>
  queryOptions({
    queryKey: userKeys.list(filters),
    queryFn: () => fetchUsers(filters),
    placeholderData: keepPreviousData,
  });

export async function createUser(body: CreateUserValues): Promise<AdminUser> {
  return unwrap<AdminUser>(await api.POST('/api/v1/users', { body }));
}

export async function renameUser(id: string, fullName: string): Promise<AdminUser> {
  return unwrap<AdminUser>(
    await api.PATCH('/api/v1/users/{id}', { params: { path: { id } }, body: { fullName } }),
  );
}

export async function changeUserRole(id: string, role: UserRole): Promise<AdminUser> {
  return unwrap<AdminUser>(
    await api.PATCH('/api/v1/users/{id}/role', { params: { path: { id } }, body: { role } }),
  );
}

export async function changeUserStatus(id: string, isActive: boolean): Promise<AdminUser> {
  return unwrap<AdminUser>(
    await api.PATCH('/api/v1/users/{id}/status', { params: { path: { id } }, body: { isActive } }),
  );
}

/** 204: la API cierra todas las sesiones del usuario. */
export async function resetUserPassword(id: string, newPassword: string): Promise<void> {
  const result = await api.POST('/api/v1/users/{id}/password', {
    params: { path: { id } },
    body: { newPassword },
  });
  if (result.error !== undefined) {
    throw ApiError.fromResponse(result.response.status, result.error);
  }
}
