/** Resultados simulados de `openapi-fetch` (`{ data }` o `{ error, response }`) para mockear `~/api/client`. */
export const ok = <T>(data: T, status = 200) => ({
  data,
  response: new Response(null, { status }),
});

export const fail = (status: number, code: string, message: string, details?: unknown) => ({
  error: { error: { code, message, ...(details ? { details } : {}) } },
  response: new Response(null, { status }),
});

export const listOf = <T>(rows: T[], page = 1) => ({
  data: rows,
  meta: { total: rows.length, page, limit: 20, totalPages: 1 },
});
