import { describe, expect, it } from 'vitest';

import { parseEnv } from './env';

describe('parseEnv', () => {
  it('devuelve un objeto tipado y quita la barra final', () => {
    const env = parseEnv({
      VITE_API_URL: 'http://localhost:3000/',
      VITE_TURNSTILE_SITE_KEY: 'abc',
    });
    expect(env).toEqual({
      apiUrl: 'http://localhost:3000',
      turnstileSiteKey: 'abc',
      siteUrl: 'http://localhost:5173',
    });
  });

  it('la clave de Turnstile es opcional', () => {
    expect(parseEnv({ VITE_API_URL: 'http://localhost:3000' }).turnstileSiteKey).toBe('');
  });

  it('VITE_SITE_URL tiene valor por defecto y se limpia', () => {
    expect(
      parseEnv({ VITE_API_URL: 'http://x.test', VITE_SITE_URL: 'https://bioaqua.com/' }).siteUrl,
    ).toBe('https://bioaqua.com');
  });

  it('falla en español si falta VITE_API_URL', () => {
    expect(() => parseEnv({})).toThrow(/VITE_API_URL/);
    expect(() => parseEnv({})).toThrow(/Configuración de entorno inválida/);
  });

  it('falla si VITE_API_URL no es una URL', () => {
    expect(() => parseEnv({ VITE_API_URL: 'no-es-url' })).toThrow(/URL válida/);
  });
});
