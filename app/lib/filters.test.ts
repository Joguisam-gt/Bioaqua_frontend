import { describe, expect, it } from 'vitest';

import {
  buildBlogParams,
  buildCatalogParams,
  buildDistributorParams,
  parseBlogFilters,
  parseCatalogFilters,
  parseDistributorFilters,
  toSearch,
} from './filters';

const sp = (s: string) => new URLSearchParams(s);

describe('filtros del catálogo en la URL', () => {
  it('lee línea, necesidad, búsqueda y página', () => {
    expect(
      parseCatalogFilters(sp('linea=facial&necesidad=hidratacion&q=%20serum%20&pagina=3')),
    ).toEqual({
      line: 'facial',
      need: 'hidratacion',
      q: 'serum',
      page: 3,
    });
  });

  it('usa página 1 si es inválida y omite vacíos', () => {
    for (const bad of ['pagina=0', 'pagina=-2', 'pagina=abc', 'pagina=1.5', '']) {
      expect(parseCatalogFilters(sp(bad)).page).toBe(1);
    }
    expect(parseCatalogFilters(sp('linea=&q=  '))).toEqual({
      line: undefined,
      need: undefined,
      q: undefined,
      page: 1,
    });
  });

  it('recorta valores demasiado largos', () => {
    expect(parseCatalogFilters(sp(`q=${'a'.repeat(300)}`)).q).toHaveLength(100);
  });

  it('un cambio de filtro vuelve a la página 1', () => {
    const current = parseCatalogFilters(sp('linea=facial&pagina=4'));
    expect(buildCatalogParams(current, { need: 'manchas' }).toString()).toBe(
      'linea=facial&necesidad=manchas',
    );
  });

  it('cambiar de página conserva los filtros y omite page=1', () => {
    const current = parseCatalogFilters(sp('linea=facial&q=crema'));
    expect(buildCatalogParams(current, { page: 2 }).toString()).toBe(
      'linea=facial&q=crema&pagina=2',
    );
    expect(buildCatalogParams(current, { page: 1 }).toString()).toBe('linea=facial&q=crema');
  });

  it('quitar un filtro lo elimina de la URL', () => {
    const current = parseCatalogFilters(sp('linea=facial&necesidad=manchas'));
    expect(buildCatalogParams(current, { line: undefined }).toString()).toBe('necesidad=manchas');
  });

  it('ida y vuelta', () => {
    const f = parseCatalogFilters(sp('linea=a&necesidad=b&q=c&pagina=2'));
    expect(parseCatalogFilters(buildCatalogParams(f))).toEqual(f);
  });
});

describe('filtros del blog y distribuidores', () => {
  it('blog: etiqueta y página', () => {
    const f = parseBlogFilters(sp('etiqueta=piel&pagina=2'));
    expect(f).toEqual({ tag: 'piel', page: 2 });
    expect(buildBlogParams(f, { tag: 'sol' }).toString()).toBe('etiqueta=sol');
    expect(buildBlogParams(f, { page: 3 }).toString()).toBe('etiqueta=piel&pagina=3');
  });

  it('distribuidores: departamento y página', () => {
    const f = parseDistributorFilters(sp('departamento=Guatemala&pagina=2'));
    expect(f).toEqual({ department: 'Guatemala', page: 2 });
    expect(buildDistributorParams(f, { department: 'Petén' }).toString()).toBe(
      'departamento=Pet%C3%A9n',
    );
    expect(buildDistributorParams(f, { department: undefined }).toString()).toBe('');
  });

  it('toSearch antepone ? solo si hay parámetros', () => {
    expect(toSearch(sp(''))).toBe('');
    expect(toSearch(sp('a=1'))).toBe('?a=1');
  });
});
