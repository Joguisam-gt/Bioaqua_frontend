import { ApiError } from '~/api/errors';

function waitText(error: ApiError): string {
  const details = error.details as { retryAfterSeconds?: unknown } | undefined;
  const seconds = typeof details?.retryAfterSeconds === 'number' ? details.retryAfterSeconds : 0;
  if (seconds <= 0) return 'unos minutos';
  const minutes = Math.ceil(seconds / 60);
  return minutes === 1 ? '1 minuto' : `${minutes} minutos`;
}

function common(e: ApiError): string | null {
  if (e.status === 429) {
    return `Demasiados intentos fallidos. Espera ${waitText(e)} antes de volver a intentarlo.`;
  }
  if (e.code === 'NETWORK_ERROR') {
    return 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';
  }
  return null;
}

/**
 * Mensaje del login. Nunca revela si el correo existe: el backend responde igual
 * (`INVALID_CREDENTIALS`) a correo inexistente, contraseña incorrecta y cuenta suspendida.
 */
export function describeLoginError(error: unknown): string {
  const e = error instanceof ApiError ? error : ApiError.network();
  const shared = common(e);
  if (shared) return shared;
  if (e.code === 'INVALID_CREDENTIALS' || e.status === 401) {
    return 'Correo o contraseña incorrectos.';
  }
  if (e.status === 400) return 'Revisa el correo y la contraseña.';
  return 'No pudimos iniciar sesión. Inténtalo de nuevo en unos minutos.';
}

export type PasswordFailure = {
  message: string;
  field?: 'currentPassword' | 'newPassword';
};

/** Errores de `POST /auth/password`. */
export function describePasswordError(error: unknown): PasswordFailure {
  const e = error instanceof ApiError ? error : ApiError.network();
  const shared = common(e);
  if (shared) return { message: shared };
  if (e.code === 'INVALID_CREDENTIALS') {
    return { message: 'La contraseña actual es incorrecta.', field: 'currentPassword' };
  }
  if (e.status === 400 && Array.isArray(e.details)) {
    const first = (e.details as Array<Record<string, unknown>>).find(
      (d) => d.path === 'newPassword' || d.path === 'currentPassword',
    );
    if (first && typeof first.message === 'string') {
      return { message: first.message, field: first.path as PasswordFailure['field'] };
    }
  }
  if (e.status === 401) {
    return { message: 'Tu sesión terminó. Inicia sesión de nuevo para cambiar la contraseña.' };
  }
  return { message: 'No pudimos cambiar la contraseña. Inténtalo de nuevo en unos minutos.' };
}
