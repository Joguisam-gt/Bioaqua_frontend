import { screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { post, product } from '../../tests/fixtures';
import { mockApi, renderPage } from '../../tests/renderPage';
import BlogPostPage from './blog.$slug';

vi.mock('~/api/client', () => ({ api: { GET: vi.fn() }, createApiClient: vi.fn() }));

const full = { ...post, content: '<p>Hola <strong>mundo</strong></p>', products: [product] };
const props = (data: unknown, slug = 'cuidado-de-la-piel') =>
  ({ loaderData: data, params: { slug } }) as unknown as ComponentProps<typeof BlogPostPage>;

describe('Detalle de artículo', () => {
  it('renderiza el HTML del servidor y los productos relacionados', () => {
    mockApi({});
    renderPage(<BlogPostPage {...props({ post: full })} />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Cuidado de la piel' }),
    ).toBeInTheDocument();
    expect(screen.getByText('mundo').tagName).toBe('STRONG');
    expect(screen.getByRole('heading', { name: 'Productos relacionados' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sérum hialurónico' })).toBeInTheDocument();
    expect(document.querySelectorAll('h1')).toHaveLength(1);
    expect(document.querySelector('script[type="application/ld+json"]')?.textContent).toContain(
      'BlogPosting',
    );
  });

  it('404 propio si el artículo no existe', async () => {
    mockApi({});
    renderPage(<BlogPostPage {...props({ post: null }, 'nada')} />);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Artículo no encontrado' }),
    ).toBeInTheDocument();
  });
});
