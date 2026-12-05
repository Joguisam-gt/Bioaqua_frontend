/** Error uniforme de la API: `{ error: { code, message, details } }`. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  /** Construye un ApiError desde el cuerpo (ya parseado o no) de una respuesta de error. */
  static fromResponse(status: number, body: unknown): ApiError {
    if (body && typeof body === 'object' && 'error' in body) {
      const e = (body as { error?: unknown }).error;
      if (e && typeof e === 'object') {
        const { code, message, details } = e as Record<string, unknown>;
        if (typeof code === 'string' && typeof message === 'string') {
          return new ApiError(status, code, message, details);
        }
      }
    }
    return new ApiError(
      status,
      'UNKNOWN_ERROR',
      status >= 500
        ? 'El servidor tuvo un problema. Inténtalo de nuevo en unos minutos.'
        : 'No se pudo completar la solicitud.',
    );
  }

  /** Error de red (sin respuesta del servidor). */
  static network(): ApiError {
    return new ApiError(
      0,
      'NETWORK_ERROR',
      'No se pudo conectar con el servidor. Revisa tu conexión.',
    );
  }
}

export type PaginationMeta = { total: number; page: number; limit: number; totalPages: number };
export type Paginated<T> = { data: T[]; meta: PaginationMeta };

type Result<D> = { data?: D; error?: unknown; response: Response };

/**
 * Desenvuelve el resultado de openapi-fetch: devuelve `data` si hay éxito
 * (quitando el sobre `{ data }`), o lanza ApiError.
 */
export function unwrap<D>(result: Result<{ data: D } | D>): D {
  if (result.error !== undefined || result.data === undefined) {
    throw ApiError.fromResponse(result.response.status, result.error);
  }
  const body = result.data as unknown;
  if (body && typeof body === 'object' && 'data' in body) return (body as { data: D }).data;
  return body as D;
}

/** Igual que `unwrap` pero conserva `meta` en listados paginados. */
export function unwrapPaginated<T>(result: Result<Paginated<T>>): Paginated<T> {
  if (result.error !== undefined || result.data === undefined) {
    throw ApiError.fromResponse(result.response.status, result.error);
  }
  return result.data;
}
