import { api } from '~/api/client';
import { ApiError } from '~/api/errors';

import { retryAfterSeconds } from './auth';
import type { components } from './schema';

type ChangePasswordRequest = components['schemas']['ChangePasswordRequest'];

/**
 * `POST /auth/password` (con Bearer y reintento tras refresh, vía `api`). 204 = cambiada y TODAS las
 * sesiones revocadas (también la actual). Lanza `ApiError` si falla.
 */
export async function changeOwnPassword(body: ChangePasswordRequest): Promise<void> {
  let result: { error?: unknown; response: Response };
  try {
    result = await api.POST('/api/v1/auth/password', { body });
  } catch (e) {
    throw e instanceof ApiError ? e : ApiError.network();
  }
  if (result.response.ok) return;
  const error = ApiError.fromResponse(result.response.status, result.error);
  const seconds =
    result.response.status === 429 ? retryAfterSeconds(result.response.headers) : undefined;
  throw seconds === undefined
    ? error
    : new ApiError(429, error.code, error.message, { retryAfterSeconds: seconds });
}
