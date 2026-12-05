import { z } from 'zod';

const envSchema = z.object({
  VITE_API_URL: z
    .string({ error: 'Falta la variable de entorno VITE_API_URL (p. ej. http://localhost:3000).' })
    .min(1, 'Falta la variable de entorno VITE_API_URL (p. ej. http://localhost:3000).')
    .pipe(z.url({ error: 'VITE_API_URL debe ser una URL válida (p. ej. http://localhost:3000).' })),
  VITE_TURNSTILE_SITE_KEY: z.string().default(''),
  VITE_SITE_URL: z
    .string()
    .default('http://localhost:5173')
    .pipe(z.url({ error: 'VITE_SITE_URL debe ser una URL válida (p. ej. https://bioaqua.com).' })),
});

export type Env = {
  apiUrl: string;
  turnstileSiteKey: string;
  /** URL pública del sitio, sin barra final (canonical, Open Graph y JSON-LD). */
  siteUrl: string;
};

/** Valida las variables de entorno de Vite y devuelve un objeto tipado. */
export function parseEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const detalle = result.error.issues.map((i) => `- ${i.message}`).join('\n');
    throw new Error(`Configuración de entorno inválida:\n${detalle}`);
  }
  return {
    apiUrl: result.data.VITE_API_URL.replace(/\/+$/, ''),
    turnstileSiteKey: result.data.VITE_TURNSTILE_SITE_KEY,
    siteUrl: result.data.VITE_SITE_URL.replace(/\/+$/, ''),
  };
}

export const env: Env = parseEnv(import.meta.env);
