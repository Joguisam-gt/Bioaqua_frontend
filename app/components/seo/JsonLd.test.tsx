import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { JsonLd, serializeJsonLd } from './JsonLd';

describe('JsonLd', () => {
  it('escapa < para que no cierre el script', () => {
    const out = serializeJsonLd({ name: '</script><script>alert(1)</script>' });
    expect(out).not.toContain('<');
    expect(out).toContain('\\u003c/script>');
    expect(JSON.parse(out)).toEqual({ name: '</script><script>alert(1)</script>' });
  });

  it('escapa los separadores U+2028 y U+2029', () => {
    const out = serializeJsonLd({ a: 'x\u2028y\u2029z' });
    expect(out).not.toMatch(/[\u2028\u2029]/);
    expect(JSON.parse(out).a).toBe('x\u2028y\u2029z');
  });

  it('renderiza un script application/ld+json con JSON válido', () => {
    const { container } = render(
      <JsonLd data={{ '@type': 'Organization', name: 'Bioaqua "BQ"' }} />,
    );
    const script = container.querySelector('script[type="application/ld+json"]');
    expect(script).not.toBeNull();
    expect(JSON.parse(script?.textContent ?? '')).toMatchObject({ name: 'Bioaqua "BQ"' });
  });
});
