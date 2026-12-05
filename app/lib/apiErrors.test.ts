import { describe, expect, it } from 'vitest';

import { ApiError } from '~/api/errors';

import {
  buildPostParams,
  buildProductParams,
  parsePostFilters,
  parseProductFilters,
} from './adminFilters';
import { describeFormError } from './apiErrors';

describe('describeFormError', () => {
  const fields = ['name', 'images', 'sku'] as const;

  it('mapea los details de un 400 a campos y también las rutas anidadas al campo raíz', () => {
    const e = new ApiError(400, 'VALIDATION_ERROR', 'Datos inválidos', [
      { path: 'name', message: 'El nombre es obligatorio' },
      { path: 'images.0.key', message: 'Clave de imagen inválida' },
      { path: 'otro', message: 'ignorado' },
    ]);
    const f = describeFormError(e, fields);
    expect(f.fieldErrors).toEqual([
      { field: 'name', message: 'El nombre es obligatorio' },
      { field: 'images', message: 'Clave de imagen inválida' },
    ]);
    expect(f.message).toMatch(/Revisa los campos marcados/);
  });

  it('códigos propios, 409/422 con el mensaje del backend, 403, red y 5xx', () => {
    expect(
      describeFormError(new ApiError(422, 'X', 'a'), [], { codeMessages: { X: 'propio' } }).message,
    ).toBe('propio');
    expect(
      describeFormError(new ApiError(409, 'DUPLICATE_RESOURCE', 'Ya existe'), []).message,
    ).toBe('Ya existe');
    expect(describeFormError(new ApiError(403, 'FORBIDDEN', 'x'), []).message).toMatch(
      /No tienes permiso/,
    );
    expect(describeFormError(ApiError.network(), [], { action: 'guardar' }).message).toMatch(
      /conexión/,
    );
    expect(
      describeFormError(new ApiError(500, 'X', 'x'), [], { action: 'guardar' }).message,
    ).toMatch(/Ocurrió un problema al guardar/);
  });
});

describe('filtros del panel en la URL', () => {
  it('productos: lee y escribe q, linea, disponible y pagina', () => {
    const f = parseProductFilters(
      new URLSearchParams('q=crema&linea=abc&disponible=true&pagina=3'),
    );
    expect(f).toEqual({ q: 'crema', lineId: 'abc', available: 'true', page: 3 });
    expect(buildProductParams(f, { page: 2 }).toString()).toBe(
      'q=crema&linea=abc&disponible=true&pagina=2',
    );
  });
  it('un cambio de filtro vuelve a la página 1; valores inválidos se ignoran', () => {
    const f = parseProductFilters(new URLSearchParams('disponible=quizas&pagina=-2'));
    expect(f).toEqual({ q: undefined, lineId: undefined, available: undefined, page: 1 });
    expect(buildProductParams({ ...f, page: 4 }, { q: 'x' }).toString()).toBe('q=x');
  });
  it('blog: estado válido', () => {
    expect(parsePostFilters(new URLSearchParams('estado=PUBLICADO')).status).toBe('PUBLICADO');
    expect(parsePostFilters(new URLSearchParams('estado=OTRO')).status).toBeUndefined();
    expect(buildPostParams({ page: 1 }, { status: 'BORRADOR' }).toString()).toBe('estado=BORRADOR');
  });
});
