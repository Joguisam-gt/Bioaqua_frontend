import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { FormField } from './form-field';
import { Input } from './input';

describe('FormField', () => {
  it('asocia la etiqueta con el control', () => {
    render(<FormField label="Correo">{(p) => <Input {...p} />}</FormField>);
    const input = screen.getByLabelText('Correo');
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(input).not.toHaveAttribute('aria-describedby');
  });

  it('con error marca aria-invalid y aria-describedby apunta al mensaje', () => {
    render(
      <FormField label="Correo" error="Correo inválido">
        {(p) => <Input {...p} />}
      </FormField>,
    );
    const input = screen.getByLabelText('Correo');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    const msg = screen.getByRole('alert');
    expect(msg).toHaveTextContent('Correo inválido');
    expect(input.getAttribute('aria-describedby')).toContain(msg.id);
  });

  it('incluye la ayuda en aria-describedby', () => {
    render(
      <FormField label="Nombre" hint="Como en tu DPI">
        {(p) => <Input {...p} />}
      </FormField>,
    );
    const input = screen.getByLabelText('Nombre');
    expect(screen.getByText('Como en tu DPI').id).toBe(input.getAttribute('aria-describedby'));
  });
});
