import { describe, expect, it } from 'vitest';

import { ApiError } from '~/api/errors';

import { describeUserError } from './userErrors';

const err = (status: number, code: string, message = 'msg del servidor', details?: unknown) =>
  new ApiError(status, code, message, details);

describe('describeUserError', () => {
  it('SELF_ACTION_NOT_ALLOWED apunta a «Mi cuenta»', () => {
    const f = describeUserError(err(409, 'SELF_ACTION_NOT_ALLOWED'), [], 'cambiar el rol');
    expect(f.message).toMatch(/tu propia cuenta/);
    expect(f.message).toMatch(/Mi cuenta/);
  });

  it('LAST_ACTIVE_ADMIN explica que debe quedar un administrador activo', () => {
    const f = describeUserError(err(409, 'LAST_ACTIVE_ADMIN'), [], 'suspender');
    expect(f.message).toMatch(/al menos un administrador activo/);
  });

  it('DUPLICATE_RESOURCE (correo repetido) se marca en el campo correo si existe', () => {
    const f = describeUserError(err(409, 'DUPLICATE_RESOURCE'), ['email', 'fullName'], 'crear');
    expect(f.fieldErrors).toEqual([{ field: 'email', message: 'Ya existe un usuario con ese correo.' }]);
  });

  it('DUPLICATE_RESOURCE sin campo correo va como mensaje global', () => {
    const f = describeUserError(err(409, 'DUPLICATE_RESOURCE'), [], 'crear');
    expect(f.message).toBe('Ya existe un usuario con ese correo.');
    expect(f.fieldErrors).toEqual([]);
  });

  it('400 de validación mapea details a campos', () => {
    const f = describeUserError(
      err(400, 'VALIDATION_ERROR', 'Datos inválidos', [
        { path: 'password', message: 'La contraseña no puede superar 72 bytes' },
      ]),
      ['email', 'password'],
      'crear',
    );
    expect(f.fieldErrors).toEqual([
      { field: 'password', message: 'La contraseña no puede superar 72 bytes' },
    ]);
  });

  it('422 usa el mensaje en español del servidor; 403, 404 y red tienen texto propio', () => {
    expect(describeUserError(err(422, 'X', 'Regla de negocio'), [], 'a').message).toBe('Regla de negocio');
    expect(describeUserError(err(403, 'FORBIDDEN'), [], 'a').message).toMatch(/No tienes permiso/);
    expect(describeUserError(err(404, 'NOT_FOUND'), [], 'a').message).toMatch(/No encontramos/);
    expect(describeUserError(new Error('boom'), [], 'crear el usuario').message).toMatch(
      /Revisa tu conexión/,
    );
  });
});
