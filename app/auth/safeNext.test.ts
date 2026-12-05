import { describe, expect, it } from 'vitest';

import { loginUrl, safeNext } from './safeNext';

describe('safeNext (anti open redirect)', () => {
  it.each([
    ['/admin', '/admin'],
    ['/admin/catalogo', '/admin/catalogo'],
    ['/admin/leads?etapa=NUEVO#x', '/admin/leads?etapa=NUEVO#x'],
    ['/admin/./crm', '/admin/crm'],
  ])('acepta la ruta interna %s', (raw, expected) => {
    expect(safeNext(raw)).toBe(expected);
  });

  it.each([
    '//evil.com',
    '///evil.com',
    'https://evil.com',
    'http://evil.com/admin',
    'javascript:alert(1)',
    'evil.com',
    'admin',
    '/\\evil.com',
    '/\\/evil.com',
    '\\\\evil.com',
    '/\t/evil.com',
    '/\n/evil.com',
    '/admin/..//evil.com',
    '/admin/../../evil.com',
    '/productos',
    '/administrador',
    '/admin/login',
    '/admin/login?next=/admin',
    '',
    `/admin/${'a'.repeat(3000)}`,
  ])('rechaza %j', (raw) => {
    expect(safeNext(raw)).toBe('/admin');
  });

  it('acepta null/undefined devolviendo el valor por defecto', () => {
    expect(safeNext(null)).toBe('/admin');
    expect(safeNext(undefined, '/admin/cuenta')).toBe('/admin/cuenta');
  });

  it('loginUrl codifica next y omite el inicio o rutas inválidas', () => {
    expect(loginUrl('/admin/catalogo?q=a b')).toBe(
      '/admin/login?next=%2Fadmin%2Fcatalogo%3Fq%3Da%2520b',
    );
    expect(loginUrl('/admin')).toBe('/admin/login');
    expect(loginUrl('//evil.com')).toBe('/admin/login');
    expect(loginUrl(null)).toBe('/admin/login');
  });
});
