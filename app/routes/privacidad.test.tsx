import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';

import Privacidad from './privacidad';

describe('Privacidad', () => {
  it('tiene un solo h1 y avisa que es un borrador', () => {
    render(
      <MemoryRouter>
        <Privacidad />
      </MemoryRouter>,
    );
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('note')).toHaveTextContent('Borrador pendiente de revisión legal');
  });
});
