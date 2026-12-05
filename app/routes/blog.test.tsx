import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { api } from '~/api/client';

import { meta1, post } from '../../tests/fixtures';
import { mockApi, renderPage } from '../../tests/renderPage';
import Blog from './blog';

vi.mock('~/api/client', () => ({ api: { GET: vi.fn() }, createApiClient: vi.fn() }));

describe('Blog', () => {
  it('lista artículos y etiquetas; filtra por etiqueta de la URL', async () => {
    mockApi({
      '/api/v1/blog/tags': { data: [{ tag: 'piel', total: 1 }] },
      '/api/v1/blog/posts': { data: [post], meta: meta1 },
    });
    renderPage(<Blog />, '/blog?etiqueta=piel');
    expect(await screen.findByRole('link', { name: 'Cuidado de la piel' })).toHaveAttribute(
      'href',
      '/blog/cuidado-de-la-piel',
    );
    expect(await screen.findByRole('link', { name: 'piel' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    expect(api.GET).toHaveBeenCalledWith(
      '/api/v1/blog/posts',
      expect.objectContaining({ params: { query: { tag: 'piel', page: 1, limit: 9 } } }),
    );
  });

  it('muestra estado vacío', async () => {
    mockApi({
      '/api/v1/blog/tags': { data: [] },
      '/api/v1/blog/posts': { data: [], meta: { ...meta1, total: 0, totalPages: 0 } },
    });
    renderPage(<Blog />, '/blog');
    expect(await screen.findByText('Aún no hay artículos')).toBeInTheDocument();
  });
});
