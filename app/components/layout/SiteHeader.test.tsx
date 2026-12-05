import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';

import { SiteHeader } from './SiteHeader';

describe('SiteHeader', () => {
  it('el botón del menú móvil alterna aria-expanded', async () => {
    render(
      <MemoryRouter>
        <SiteHeader />
      </MemoryRouter>,
    );
    const btn = screen.getByRole('button', { name: 'Abrir menú' });
    expect(btn).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(btn);
    const closeBtn = screen.getByRole('button', { name: 'Cerrar menú' });
    expect(closeBtn).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(closeBtn);
    expect(screen.getByRole('button', { name: 'Abrir menú' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('incluye enlaces de navegación y CTA', () => {
    render(
      <MemoryRouter>
        <SiteHeader />
      </MemoryRouter>,
    );
    expect(screen.getAllByRole('link', { name: 'Productos' })[0]).toHaveAttribute(
      'href',
      '/productos',
    );
    expect(screen.getAllByRole('link', { name: 'Blog' })[0]).toHaveAttribute('href', '/blog');
    expect(screen.getAllByRole('link', { name: 'Quiero ser distribuidor' }).length).toBeGreaterThan(
      0,
    );
    expect(screen.getAllByRole('link', { name: 'Iniciar sesión' })[0]).toHaveAttribute(
      'href',
      '/admin/login',
    );
  });
});
