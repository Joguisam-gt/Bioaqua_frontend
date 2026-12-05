import type { components } from '~/api/schema';

export type Role = components['schemas']['Role'];

/**
 * Permisos del panel. Copia de las claves de `PERMISSIONS` en
 * `../Bioaqua_Backend/src/shared/auth/permissions.js` (fuente de verdad).
 * `permissions.test.ts` importa ese archivo y falla si las listas divergen.
 */
export const PERMISSIONS = [
  'blog:manage',
  'catalog:manage',
  'crm:access',
  'crm:delete',
  'crm:reassign',
  'distributors:manage',
  'media:manage',
  'users:manage',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const KNOWN = new Set<string>(PERMISSIONS);

export function isPermission(value: unknown): value is Permission {
  return typeof value === 'string' && KNOWN.has(value);
}

/** Filtra la lista de `GET /auth/me` a permisos conocidos (los desconocidos se ignoran). */
export function toPermissions(raw: unknown): Permission[] {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter(isPermission))].sort();
}

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Administración',
  MERCADEO: 'Mercadeo',
  VENTAS: 'Ventas',
};
