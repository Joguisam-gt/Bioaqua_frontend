import { ApiError } from '~/api/errors';

export type SubmitFailure = {
  /** Mensaje global (región aria-live). */
  message: string;
  /** Errores por campo mapeados desde `details` del 400. */
  fieldErrors: Array<{ field: string; message: string }>;
  /** El token de Turnstile ya no sirve: hay que resetear el widget. */
  resetCaptcha: boolean;
};

/** Traduce un error de la API a mensajes para el usuario. `knownFields` limita el mapeo a campos del formulario. */
export function describeSubmitError(error: unknown, knownFields: readonly string[]): SubmitFailure {
  const e = error instanceof ApiError ? error : ApiError.network();
  const base = { fieldErrors: [], resetCaptcha: true };

  if (e.status === 429) {
    return {
      ...base,
      message: 'Demasiados intentos. Espera unos minutos antes de volver a enviar el formulario.',
    };
  }
  if (e.code === 'CAPTCHA_INVALID') {
    return {
      ...base,
      message: 'No pudimos verificar que eres una persona. Completa la verificación de nuevo.',
    };
  }
  if (e.status === 400 && Array.isArray(e.details)) {
    const fieldErrors: SubmitFailure['fieldErrors'] = [];
    for (const d of e.details as Array<Record<string, unknown>>) {
      const path = typeof d.path === 'string' ? d.path : '';
      const message = typeof d.message === 'string' ? d.message : '';
      if (message && knownFields.includes(path)) fieldErrors.push({ field: path, message });
    }
    return {
      fieldErrors,
      resetCaptcha: true,
      message:
        fieldErrors.length > 0
          ? 'Revisa los campos marcados e inténtalo de nuevo.'
          : 'Algunos datos no son válidos. Revisa el formulario e inténtalo de nuevo.',
    };
  }
  if (e.code === 'NETWORK_ERROR') {
    return {
      ...base,
      message: 'No pudimos enviar tu solicitud. Revisa tu conexión e inténtalo de nuevo.',
    };
  }
  return {
    ...base,
    message: 'Ocurrió un problema al enviar tu solicitud. Inténtalo de nuevo en unos minutos.',
  };
}
