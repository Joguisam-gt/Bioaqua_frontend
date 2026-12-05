import { ApiError } from '~/api/errors';
import { describeFormError, type FormFailure } from '~/lib/apiErrors';

/** Mensajes por código del backend (`errorCodes.js`) para las acciones sobre usuarios. */
export const USER_CODE_MESSAGES: Record<string, string> = {
  SELF_ACTION_NOT_ALLOWED:
    'No puedes aplicar esta acción a tu propia cuenta desde aquí. Usa «Mi cuenta» para cambiar tu contraseña.',
  LAST_ACTIVE_ADMIN:
    'Debe quedar al menos un administrador activo. Asigna primero el rol de administrador a otra persona activa.',
};

export const DUPLICATE_EMAIL_MESSAGE = 'Ya existe un usuario con ese correo.';

/** Traduce un error de la API en una acción sobre usuarios a mensajes en español. */
export function describeUserError(
  error: unknown,
  knownFields: readonly string[],
  action: string,
): FormFailure {
  if (error instanceof ApiError && error.code === 'DUPLICATE_RESOURCE') {
    return knownFields.includes('email')
      ? {
          message: 'Revisa los campos marcados e inténtalo de nuevo.',
          fieldErrors: [{ field: 'email', message: DUPLICATE_EMAIL_MESSAGE }],
        }
      : { message: DUPLICATE_EMAIL_MESSAGE, fieldErrors: [] };
  }
  return describeFormError(error, knownFields, { codeMessages: USER_CODE_MESSAGES, action });
}
