import { screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { product } from '../../tests/fixtures';
import { mockApi, renderPage } from '../../tests/renderPage';
import ProductDetail from './productos.$slug';

vi.mock('~/api/client', () => ({ api: { GET: vi.fn() }, createApiClient: vi.fn() }));

const props = (data: unknown, slug = 'serum-hialuronico') =>
  ({ loaderData: data, params: { slug } }) as unknown as ComponentProps<typeof ProductDetail>;

describe('Detalle de producto', () => {
  it('con datos del loader (prerender) muestra el producto sin llamar a la API', () => {
    mockApi({});
    renderPage(<ProductDetail {...props({ product })} />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Sérum hialurónico' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Disponible este mes')).toBeInTheDocument();
    expect(screen.getByText('Ácido hialurónico')).toBeInTheDocument();
    expect(document.querySelectorAll('h1')).toHaveLength(1);
    expect(document.querySelector('script[type="application/ld+json"]')?.textContent).toContain(
      '"@type":"Product"',
    );
  });

  it('sin datos del loader, los obtiene en el cliente', async () => {
    mockApi({ '/api/v1/catalog/products/{slug}': { data: product } });
    renderPage(<ProductDetail {...props({ product: null })} />);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Sérum hialurónico' }),
    ).toBeInTheDocument();
  });

  it('404 propio si el producto no existe', async () => {
    mockApi({});
    renderPage(<ProductDetail {...props({ product: null }, 'no-existe')} />);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Producto no encontrado' }),
    ).toBeInTheDocument();
  });
});
