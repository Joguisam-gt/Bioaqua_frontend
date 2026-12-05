import { describe, expect, it } from 'vitest';

import { ApiError, unwrap, unwrapPaginated } from './errors';

describe('ApiError.fromResponse', () => {
  it('parsea la forma { error: { code, message, details } }', () => {
    const e = ApiError.fromResponse(422, {
      error: { code: 'VALIDATION_ERROR', message: 'Datos inválidos', details: [{ path: 'email' }] },
    });
    expect(e).toBeInstanceOf(ApiError);
    expect(e.status).toBe(422);
    expect(e.code).toBe('VALIDATION_ERROR');
    expect(e.message).toBe('Datos inválidos');
    expect(e.details).toEqual([{ path: 'email' }]);
  });

  it('usa un fallback en español si el cuerpo no es JSON de error', () => {
    const e = ApiError.fromResponse(500, undefined);
    expect(e.code).toBe('UNKNOWN_ERROR');
    expect(e.message).toMatch(/servidor/);
    expect(ApiError.fromResponse(404, '<html>').message).toMatch(/solicitud/);
  });

  it('crea un error de red', () => {
    const e = ApiError.network();
    expect(e.status).toBe(0);
    expect(e.code).toBe('NETWORK_ERROR');
    expect(e.message).toMatch(/conexión/);
  });
});

describe('unwrap', () => {
  const response = (status: number) => new Response(null, { status });

  it('quita el sobre { data }', () => {
    expect(unwrap({ data: { data: { id: 1 } }, response: response(200) })).toEqual({ id: 1 });
  });

  it('lanza ApiError cuando hay error', () => {
    const error = { error: { code: 'NOT_FOUND', message: 'No existe' } };
    expect(() => unwrap({ error, response: response(404) })).toThrow(ApiError);
    try {
      unwrap({ error, response: response(404) });
    } catch (e) {
      expect((e as ApiError).code).toBe('NOT_FOUND');
    }
  });

  it('unwrapPaginated conserva data y meta', () => {
    const page = { data: [1, 2], meta: { total: 2, page: 1, limit: 20, totalPages: 1 } };
    expect(unwrapPaginated({ data: page, response: response(200) })).toEqual(page);
  });
});
