import { ApiError } from '~/api/errors';

export type FormFailure = {
  /** Mensaje global (región aria-live). */
  message: string;
  /** Errores por campo mapeados desde `details` del 400. */
  fieldErrors: Array<{ field: string; message: string }>;
};

type Options = {
  /** Mensajes propios por código de error de la API (p. ej. `DISTRIBUTOR_INCOMPLETE`). */
  codeMessages?: Record<string, string>;
  /** Cómo llamar a la acción en los mensajes genéricos ("guardar el producto"). */
  action?: string;
};

/**
 * Traduce un error de la API de un formulario del panel a mensajes en español.
 * Los `details` de un 400 (`{ path, message }`) se mapean a `knownFields`; una ruta anidada
 * ("images.0.key") se asigna a su campo raíz ("images") si es el que existe en el formulario.
 */
export function describeFormError(
  error: unknown,
  knownFields: readonly string[],
  options: Options = {},
): FormFailure {
  const e = error instanceof ApiError ? error : ApiError.network();
  const action = options.action ?? 'guardar los cambios';

  const custom = options.codeMessages?.[e.code];
  if (custom) return { message: custom, fieldErrors: [] };

  if (e.status === 400 && Array.isArray(e.details)) {
    const fieldErrors: FormFailure['fieldErrors'] = [];
    for (const d of e.details as Array<Record<string, unknown>>) {
      const path = typeof d.path === 'string' ? d.path : '';
      const message = typeof d.message === 'string' ? d.message : '';
      if (!message) continue;
      const field = knownFields.includes(path)
        ? path
        : knownFields.find((f) => path.startsWith(`${f}.`));
      if (field) fieldErrors.push({ field, message });
    }
    return {
      fieldErrors,
      message:
        fieldErrors.length > 0
          ? 'Revisa los campos marcados e inténtalo de nuevo.'
          : `Algunos datos no son válidos. Revisa el formulario e inténtalo de nuevo.`,
    };
  }
  switch (e.status) {
    case 0:
      return {
        message: `No pudimos ${action}. Revisa tu conexión e inténtalo de nuevo.`,
        fieldErrors: [],
      };
    case 401:
      return { message: 'Tu sesión terminó. Vuelve a entrar para continuar.', fieldErrors: [] };
    case 403:
      return { message: 'No tienes permiso para realizar esta acción.', fieldErrors: [] };
    case 404:
      return { message: 'No encontramos el registro. Puede que ya no exista.', fieldErrors: [] };
    case 409:
    case 422:
      // El backend envía mensajes en español pensados para el usuario (duplicados, reglas de negocio).
      return { message: e.message, fieldErrors: [] };
    case 429:
      return {
        message: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.',
        fieldErrors: [],
      };
    default:
      return {
        message: `Ocurrió un problema al ${action}. Inténtalo de nuevo en unos minutos.`,
        fieldErrors: [],
      };
  }
}

/** Mensaje corto para errores de lecturas/acciones sueltas (toasts). */
export function errorMessage(error: unknown, action = 'completar la acción'): string {
  return describeFormError(error, [], { action }).message;
}
