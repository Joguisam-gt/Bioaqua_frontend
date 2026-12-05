import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { meta1, product } from '../../tests/fixtures';
import { mockApi, renderPage } from '../../tests/renderPage';
import Home from './home';

vi.mock('~/api/client', () => ({ api: { GET: vi.fn() }, createApiClient: vi.fn() }));

describe('Inicio', () => {
  it('muestra líneas y productos reales de la API y los llamados a acción', async () => {
    mockApi({
      '/api/v1/catalog/lines': {
        data: [{ name: 'Facial', slug: 'facial', description: 'Cuidado facial' }],
      },
      '/api/v1/catalog/products': { data: [product], meta: meta1 },
    });
    renderPage(<Home />);

    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Sérum hialurónico' })).toHaveAttribute(
      'href',
      '/productos/serum-hialuronico',
    );
    expect(await screen.findByRole('link', { name: 'Facial' })).toHaveAttribute(
      'href',
      '/productos?linea=facial',
    );
    expect(screen.getAllByRole('link', { name: 'Quiero ser distribuidor' })[0]).toHaveAttribute(
      'href',
      '/distribuidores/unirse',
    );
    expect(screen.getByRole('link', { name: 'Contáctanos' })).toHaveAttribute('href', '/contacto');
  });

  it('muestra error si falla la API de productos', async () => {
    mockApi({
      '/api/v1/catalog/lines': { data: [] },
      '/api/v1/catalog/products': { status: 500, body: {} },
    });
    renderPage(<Home />);
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar');
  });
});
