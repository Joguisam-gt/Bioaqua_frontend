import { describe, expect, it, vi } from 'vitest';

import { PRERENDER_PLACEHOLDER, resolvePrerenderPaths, STATIC_PRERENDER_PATHS } from './prerender';

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });

describe('resolvePrerenderPaths', () => {
  it('añade un detalle por cada slug de la API (paginando)', async () => {
    const fetchImpl = vi.fn(async (url: string) => {
      if (url.includes('catalog/products')) {
        const page = Number(new URL(url).searchParams.get('page'));
        return ok({
          data: [{ slug: page === 1 ? 'serum' : 'crema' }],
          meta: { totalPages: 2 },
        });
      }
      return ok({ data: [{ slug: 'cuidado-piel' }], meta: { totalPages: 1 } });
    });
    const paths = await resolvePrerenderPaths({ apiUrl: 'http://api.test/', fetchImpl });
    expect(paths).toEqual([
      ...STATIC_PRERENDER_PATHS,
      '/productos/serum',
      '/productos/crema',
      '/blog/cuidado-piel',
    ]);
  });

  it('si la API falla no lanza: avisa y deja solo el slug de relleno', async () => {
    const warn = vi.fn();
    const paths = await resolvePrerenderPaths({
      apiUrl: 'http://api.test',
      fetchImpl: async () => {
        throw new Error('ECONNREFUSED');
      },
      warn,
    });
    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0]?.[0]).toMatch(/API no disponible/);
    expect(paths).toEqual([
      ...STATIC_PRERENDER_PATHS,
      `/productos/${PRERENDER_PLACEHOLDER}`,
      `/blog/${PRERENDER_PLACEHOLDER}`,
    ]);
  });

  it('trata una respuesta HTTP de error como API no disponible', async () => {
    const warn = vi.fn();
    const paths = await resolvePrerenderPaths({
      apiUrl: 'http://api.test',
      fetchImpl: async () => ({ ok: false, status: 503, json: async () => ({}) }),
      warn,
    });
    expect(warn).toHaveBeenCalledOnce();
    expect(paths).toContain(`/blog/${PRERENDER_PLACEHOLDER}`);
  });

  it('sin URL de API avisa y no consulta nada', async () => {
    const fetchImpl = vi.fn();
    const warn = vi.fn();
    const paths = await resolvePrerenderPaths({ fetchImpl, warn });
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledOnce();
    expect(paths.length).toBe(STATIC_PRERENDER_PATHS.length + 2);
  });
});
