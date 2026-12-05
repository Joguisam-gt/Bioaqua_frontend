import { api } from '~/api/client';
import { ApiError } from '~/api/errors';
import type { ContactLeadBody, DistributorLeadBody } from '~/lib/schemas/leads';

const FALLBACK = 'Gracias, recibimos tu solicitud';

type Result = { data?: { message?: string }; error?: unknown; response: Response };

async function run(call: () => Promise<Result>): Promise<string> {
  let result: Result;
  try {
    result = await call();
  } catch (e) {
    throw e instanceof ApiError ? e : ApiError.network();
  }
  if (result.error !== undefined) {
    throw ApiError.fromResponse(result.response.status, result.error);
  }
  return result.data?.message ?? FALLBACK;
}

/** `POST /leads/distributor`. Devuelve el mensaje del 202; lanza `ApiError` si falla. */
export const submitDistributorLead = (body: DistributorLeadBody) =>
  run(() => api.POST('/api/v1/leads/distributor', { body }) as Promise<Result>);

/** `POST /leads/contact`. Devuelve el mensaje del 202; lanza `ApiError` si falla. */
export const submitContactLead = (body: ContactLeadBody) =>
  run(() => api.POST('/api/v1/leads/contact', { body }) as Promise<Result>);
