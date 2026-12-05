import type { Permission } from '~/auth/permissions';

export type AdminNavItem = {
  to: string;
  label: string;
  /** Descripción corta para los accesos del inicio. */
  description: string;
  /** Sin permiso = visible para cualquier sesión. */
  permission?: Permission;
  end?: boolean;
};

/** Secciones del panel (el orden es el del menú). Los permisos coinciden con los del backend. */
export const ADMIN_NAV: readonly AdminNavItem[] = [
  { to: '/admin', label: 'Inicio', description: 'Resumen del panel', end: true },
  {
    to: '/admin/crm',
    label: 'Dashboard CRM',
    description: 'Embudo de distribuidores y métricas de ventas',
    permission: 'crm:access',
    end: true,
  },
  {
    to: '/admin/crm/embudo',
    label: 'Embudo',
    description: 'Kanban de distribuidores por etapa',
    permission: 'crm:access',
  },
  {
    to: '/admin/leads',
    label: 'Leads',
    description: 'Prospectos, bitácora y seguimiento',
    permission: 'crm:access',
  },
  {
    to: '/admin/catalogo',
    label: 'Catálogo',
    description: 'Líneas, productos y disponibilidad mensual',
    permission: 'catalog:manage',
  },
  {
    to: '/admin/blog',
    label: 'Blog',
    description: 'Artículos, borradores y publicación',
    permission: 'blog:manage',
  },
  {
    to: '/admin/distribuidores',
    label: 'Distribuidores',
    description: 'Fichas públicas del directorio y su visibilidad',
    permission: 'distributors:manage',
  },
  {
    to: '/admin/usuarios',
    label: 'Usuarios',
    description: 'Cuentas internas, roles y estado',
    permission: 'users:manage',
  },
  { to: '/admin/design', label: 'Diseño', description: 'Guía de estilo del sitio' },
  { to: '/admin/cuenta', label: 'Mi cuenta', description: 'Cambiar tu contraseña' },
];

/** Secciones visibles según los permisos de la sesión. */
export function visibleNav(has: (p: Permission) => boolean): AdminNavItem[] {
  return ADMIN_NAV.filter((item) => !item.permission || has(item.permission));
}
