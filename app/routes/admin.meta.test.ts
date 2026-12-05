import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

// Todas las rutas de /admin (salvo el layout, que no tiene meta propio) deben llevar noindex.
const dir = resolve(process.cwd(), 'app/routes');
const files = readdirSync(dir).filter(
  (f) => /^admin\..+\.tsx$/.test(f) && !f.includes('.test.') && f !== 'admin.layout.tsx',
);

describe('noindex en /admin', () => {
  it('hay rutas de admin que revisar', () => {
    expect(files.length).toBeGreaterThanOrEqual(10);
  });

  it.each(files)('%s exporta meta con robots noindex', async (file) => {
    const mod = (await import(/* @vite-ignore */ `./${file.replace(/\.tsx$/, '')}`)) as {
      meta?: () => Array<Record<string, string>>;
    };
    expect(mod.meta).toBeTypeOf('function');
    const robots = mod.meta!().find((m) => m.name === 'robots');
    expect(robots?.content).toContain('noindex');
  });
});
