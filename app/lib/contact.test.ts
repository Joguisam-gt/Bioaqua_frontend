import { describe, expect, it } from 'vitest';

import { normalizePhone, telUrl, whatsappUrl } from './contact';

describe('enlaces de contacto', () => {
  it('añade el prefijo de Guatemala a números de 8 dígitos', () => {
    expect(whatsappUrl('5555 1234')).toBe('https://wa.me/50255551234');
    expect(telUrl('5555-1234')).toBe('tel:+50255551234');
  });

  it('respeta números que ya traen país y limpia símbolos', () => {
    expect(whatsappUrl('+502 5555 1234')).toBe('https://wa.me/50255551234');
    expect(normalizePhone('(1) 202-555-0100')).toBe('12025550100');
  });

  it('devuelve null si no es un número utilizable', () => {
    for (const bad of [null, undefined, '', 'abc', '123', '1234567890123456789']) {
      expect(whatsappUrl(bad)).toBeNull();
      expect(telUrl(bad)).toBeNull();
    }
  });

  it('codifica el texto prellenado', () => {
    expect(whatsappUrl('55551234', 'Hola, ¿qué tal?')).toBe(
      'https://wa.me/50255551234?text=Hola%2C%20%C2%BFqu%C3%A9%20tal%3F',
    );
  });
});
