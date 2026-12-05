import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { api } from '~/api/client';

import { meta1, product } from '../../tests/fixtures';
import { mockApi, renderPage } from '../../tests/renderPage';
import Productos from './productos';

vi.mock('~/api/client', () => ({ api: { GET: vi.fn() }, createApiClient: vi.fn() }));

const base = {
  '/api/v1/catalog/lines': { data: [{ name: 'Facial', slug: 'facial' }] },
  '/api/v1/catalog/needs': { data: ['hidratacion'] },
};

describe('Catálogo', () => {
  it('lista productos, con filtros etiquetados', async () => {
    mockApi({ ...base, '/api/v1/catalog/products': { data: [product], meta: meta1 } });
    renderPage(<Productos />, '/productos');
    expect(await screen.findByRole('link', { name: 'Sérum hialurónico' })).toBeInTheDocument();
    expect(screen.getByLabelText('Línea')).toBeInTheDocument();
    expect(screen.getByLabelText('Necesidad')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('1 producto');
  });

  it('lee los filtros de la URL y los envía a la API', async () => {
    mockApi({ ...base, '/api/v1/catalog/products': { data: [product], meta: meta1 } });
    renderPage(<Productos />, '/productos?linea=facial&necesidad=hidratacion&q=serum&pagina=2');
    await screen.findByRole('link', { name: 'Sérum hialurónico' });
    expect(api.GET).toHaveBeenCalledWith(
      '/api/v1/catalog/products',
      expect.objectContaining({
        params: {
          query: { line: 'facial', need: 'hidratacion', q: 'serum', page: 2, limit: 12 },
        },
      }),
    );
  });

  it('cambiar la línea actualiza la consulta', async () => {
    mockApi({ ...base, '/api/v1/catalog/products': { data: [product], meta: meta1 } });
    renderPage(<Productos />, '/productos');
    await screen.findByRole('link', { name: 'Sérum hialurónico' });
    await screen.findByRole('option', { name: 'Facial' });
    await userEvent.selectOptions(screen.getByLabelText('Línea'), 'facial');
    await waitFor(() =>
      expect(api.GET).toHaveBeenCalledWith(
        '/api/v1/catalog/products',
        expect.objectContaining({
          params: { query: expect.objectContaining({ line: 'facial', page: 1 }) },
        }),
      ),
    );
  });

  it('muestra estado vacío', async () => {
    mockApi({
      ...base,
      '/api/v1/catalog/products': { data: [], meta: { ...meta1, total: 0, totalPages: 0 } },
    });
    renderPage(<Productos />, '/productos?q=nada');
    expect(await screen.findByText('No encontramos productos')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Limpiar filtros' })).toBeInTheDocument();
  });

  it('muestra skeleton mientras carga y error si falla', async () => {
    mockApi({ ...base, '/api/v1/catalog/products': { status: 500, body: {} } });
    renderPage(<Productos />, '/productos');
    expect(screen.getByTestId('skeleton')).toBeInTheDocument();
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar');
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });

  it('pagina con enlaces que conservan los filtros', async () => {
    mockApi({
      ...base,
      '/api/v1/catalog/products': { data: [product], meta: { ...meta1, totalPages: 3 } },
    });
    renderPage(<Productos />, '/productos?linea=facial');
    const next = await screen.findByRole('link', { name: 'Página 2' });
    expect(next).toHaveAttribute('href', '/productos?linea=facial&pagina=2');
  });
});
