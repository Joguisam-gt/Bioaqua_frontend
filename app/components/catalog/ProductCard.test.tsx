import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ProductCard } from './ProductCard';

describe('ProductCard', () => {
  it('muestra imagen con alt y carga diferida', () => {
    render(
      <ProductCard
        name="Sérum"
        lineName="Hidratación"
        imageUrl="/a.jpg"
        imageAlt="Frasco de sérum"
      />,
    );
    const img = screen.getByRole('img', { name: 'Frasco de sérum' });
    expect(img).toHaveAttribute('loading', 'lazy');
  });

  it('usa el nombre como alt si no hay alt', () => {
    render(<ProductCard name="Sérum" lineName="Hidratación" imageUrl="/a.jpg" />);
    expect(screen.getByRole('img', { name: 'Sérum' })).toBeInTheDocument();
  });

  it('sin imagen muestra placeholder y ninguna img', () => {
    render(<ProductCard name="Sérum" lineName="Hidratación" />);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByTestId('product-placeholder')).toBeInTheDocument();
  });

  it('muestra línea, presentación y disponibilidad', () => {
    render(<ProductCard name="Sérum" lineName="Hidratación" presentation="30 ml" available />);
    expect(screen.getByText('Hidratación')).toBeInTheDocument();
    expect(screen.getByText(/30 ml · Disponible este mes/)).toBeInTheDocument();
  });
});
