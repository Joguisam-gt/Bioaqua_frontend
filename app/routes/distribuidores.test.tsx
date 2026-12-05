import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { api } from '~/api/client';

import { distributor, meta1 } from '../../tests/fixtures';
import { mockApi, renderPage } from '../../tests/renderPage';
import Distribuidores from './distribuidores';

vi.mock('~/api/client', () => ({ api: { GET: vi.fn() }, createApiClient: vi.fn() }));

describe('Directorio de distribuidores', () => {
  it('muestra tarjetas con teléfono y WhatsApp seguros', async () => {
    mockApi({
      '/api/v1/distributors/departments': { data: [{ department: 'Guatemala', total: 1 }] },
      '/api/v1/distributors': { data: [distributor], meta: meta1 },
    });
    renderPage(<Distribuidores />, '/distribuidores?departamento=Guatemala');
    const tel = await screen.findByRole('link', { name: /Llamar/ });
    expect(tel).toHaveAttribute('href', 'tel:+50255551234');
    const wa = screen.getByRole('link', { name: /WhatsApp/ });
    expect(wa.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/50255559876/);
    expect(wa).toHaveAttribute('target', '_blank');
    expect(wa).toHaveAttribute('rel', 'noopener noreferrer');
    expect(api.GET).toHaveBeenCalledWith(
      '/api/v1/distributors',
      expect.objectContaining({
        params: { query: { department: 'Guatemala', page: 1, limit: 12 } },
      }),
    );
  });

  it('muestra estado vacío', async () => {
    mockApi({
      '/api/v1/distributors/departments': { data: [] },
      '/api/v1/distributors': { data: [], meta: { ...meta1, total: 0, totalPages: 0 } },
    });
    renderPage(<Distribuidores />, '/distribuidores');
    expect(await screen.findByText('Sin distribuidores en esta zona')).toBeInTheDocument();
  });
});
