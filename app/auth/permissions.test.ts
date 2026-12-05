import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { describe, expect, it } from 'vitest';

import { ADMIN_NAV } from '~/components/admin/adminNav';

import { isPermission, PERMISSIONS, toPermissions } from './permissions';

// Fuente de verdad: la matriz de permisos del backend (repo hermano).
// Vitest corre desde la raíz del frontend.
const BACKEND_PERMISSIONS = resolve(
  process.cwd(),
  '../Bioaqua_Backend/src/shared/auth/permissions.js',
);
const hasBackend = existsSync(BACKEND_PERMISSIONS);

describe('permisos', () => {
  it.skipIf(!hasBackend)('coinciden exactamente con PERMISSIONS del backend', () => {
    // Se importa el módulo REAL del backend con Node (fuera de Vite, que no sirve archivos fuera de
    // la raíz), no un regex: si alguien añade, quita o renombra un permiso, esto falla.
    const script = `import(${JSON.stringify(pathToFileURL(BACKEND_PERMISSIONS).href)}).then((m) =>
      process.stdout.write(JSON.stringify({ PERMISSIONS: m.PERMISSIONS, ROLE_NAMES: m.ROLE_NAMES })))`;
    const backend = JSON.parse(
      execFileSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8' }),
    ) as { PERMISSIONS: Record<string, readonly string[]>; ROLE_NAMES: readonly string[] };
    expect([...PERMISSIONS].sort()).toEqual(Object.keys(backend.PERMISSIONS).sort());
    expect([...backend.ROLE_NAMES].sort()).toEqual(['ADMIN', 'MERCADEO', 'VENTAS']);
  });

  it('toPermissions filtra desconocidos, duplicados y valores no string', () => {
    expect(toPermissions(['crm:access', 'x:y', 3, 'crm:access', 'blog:manage'])).toEqual([
      'blog:manage',
      'crm:access',
    ]);
    expect(toPermissions('crm:access')).toEqual([]);
    expect(isPermission('users:manage')).toBe(true);
  });

  it('el menú solo usa permisos conocidos', () => {
    for (const item of ADMIN_NAV) {
      if (item.permission) expect(isPermission(item.permission)).toBe(true);
    }
  });
});
