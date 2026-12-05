import { createApiClient } from '~/api/client';
import { env } from '~/config/env';

/**
 * Cliente de la API para los `loader` (solo corren en el build, al prerenderizar).
 * `PRERENDER_API_URL` tiene prioridad sobre `VITE_API_URL`.
 */
export const createBuildApiClient = () =>
  createApiClient(process.env.PRERENDER_API_URL ?? env.apiUrl);
