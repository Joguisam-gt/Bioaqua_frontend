import type { ReactNode } from 'react';

import { Forbidden } from '~/components/admin/Forbidden';

import { useAuth } from './AuthProvider';
import type { Permission } from './permissions';

/**
 * Muestra `children` solo si la sesión tiene el permiso; si no, la página 403.
 * Es una ayuda de interfaz: la autorización real la hace la API en cada petición.
 */
export function RequirePermission({
  permission,
  children,
  fallback,
}: {
  permission: Permission;
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const { hasPermission } = useAuth();
  if (!hasPermission(permission)) return <>{fallback ?? <Forbidden />}</>;
  return <>{children}</>;
}
