import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Button } from './button';

describe('Button', () => {
  it('aplica la variante primary por defecto y type=button', () => {
    render(<Button>Enviar</Button>);
    const b = screen.getByRole('button', { name: 'Enviar' });
    expect(b).toHaveClass('bg-ink');
    expect(b).toHaveAttribute('type', 'button');
  });

  it.each([
    ['secondary', 'border-ink'],
    ['accent', 'bg-accent'],
    ['ghost', 'bg-transparent'],
    ['link', 'underline'],
  ] as const)('variante %s', (variant, cls) => {
    render(<Button variant={variant}>x</Button>);
    expect(screen.getByRole('button')).toHaveClass(cls);
  });

  it('disabled deshabilita el botón', () => {
    render(<Button disabled>x</Button>);
    expect(screen.getByRole('button')).toBeDisabled();
  });

  it('loading deshabilita y marca aria-busy', () => {
    render(<Button loading>Enviando</Button>);
    const b = screen.getByRole('button');
    expect(b).toBeDisabled();
    expect(b).toHaveAttribute('aria-busy', 'true');
  });

  it('asChild renderiza el hijo (enlace)', () => {
    render(
      <Button asChild>
        <a href="/x">Ir</a>
      </Button>,
    );
    expect(screen.getByRole('link', { name: 'Ir' })).toHaveAttribute('href', '/x');
  });
});
