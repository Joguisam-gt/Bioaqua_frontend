import { describe, expect, it } from 'vitest';

import { absoluteUrl, buildMeta, productLd, truncate } from './seo';

describe('seo', () => {
  it('construye URLs absolutas sin dobles barras', () => {
    expect(absoluteUrl('/productos', 'https://bioaqua.com/')).toBe('https://bioaqua.com/productos');
    expect(absoluteUrl('productos', 'https://bioaqua.com')).toBe('https://bioaqua.com/productos');
    expect(absoluteUrl('https://cdn.test/a.webp')).toBe('https://cdn.test/a.webp');
  });

  it('recorta sin cortar palabras', () => {
    expect(truncate('uno dos tres', 100)).toBe('uno dos tres');
    expect(truncate('palabra '.repeat(40), 50).endsWith('…')).toBe(true);
    expect(truncate(null)).toBe('');
  });

  it('buildMeta incluye title, canonical y Open Graph', () => {
    const m = buildMeta({
      title: 'Productos',
      description: 'd',
      path: '/productos',
      image: 'https://x/y.jpg',
    });
    expect(m).toContainEqual({ title: 'Productos | Bioaqua' });
    expect(m.find((x) => 'rel' in x && x.rel === 'canonical')).toMatchObject({
      href: expect.stringMatching(/\/productos$/),
    });
    expect(m).toContainEqual({ property: 'og:image', content: 'https://x/y.jpg' });
    expect(m.some((x) => 'property' in x && x.property === 'og:title')).toBe(true);
  });

  it('Product no incluye precio (offers)', () => {
    const ld = productLd({ slug: 'a', name: 'A', images: [] });
    expect(ld).not.toHaveProperty('offers');
    expect(ld['@type']).toBe('Product');
  });
});
