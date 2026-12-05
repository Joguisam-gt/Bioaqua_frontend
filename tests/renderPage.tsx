import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';

import { api } from '~/api/client';

/** Renderiza una página con router en memoria y un QueryClient limpio (sin reintentos). */
export function renderPage(ui: ReactElement, url = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

type Handler = unknown | ((init: unknown) => unknown);

/**
 * Configura el `api.GET` simulado (el test debe haber hecho `vi.mock('~/api/client', ...)`).
 * `routes` asocia la ruta de la API con el cuerpo de la respuesta; un `Error` simula fallo
 * de servidor (status indicado en `status`).
 */
export function mockApi(routes: Record<string, Handler | { status: number; body: unknown }>) {
  vi.mocked(api.GET).mockImplementation((async (path: string, init: unknown) => {
    const entry = routes[path];
    if (entry === undefined) {
      return {
        error: { error: { code: 'NOT_FOUND', message: 'No existe' } },
        response: { status: 404 },
      };
    }
    if (typeof entry === 'object' && entry !== null && 'status' in entry && 'body' in entry) {
      const e = entry as { status: number; body: unknown };
      return { error: e.body, response: { status: e.status } };
    }
    const body = typeof entry === 'function' ? (entry as (i: unknown) => unknown)(init) : entry;
    return { data: body, response: { status: 200 } };
  }) as never);
}
