import type { Config } from '@react-router/dev/config';
import { loadEnv } from 'vite';

import { resolvePrerenderPaths } from './app/lib/prerender';

// API usada solo al hacer build para conocer los slugs y prerenderizar los detalles.
// PRERENDER_API_URL tiene prioridad sobre VITE_API_URL (de entorno o de .env).
const fileEnv = loadEnv('production', process.cwd(), '');
const apiUrl = process.env.PRERENDER_API_URL ?? process.env.VITE_API_URL ?? fileEnv.VITE_API_URL;

// La función se evalúa varias veces durante el build: se memoriza para consultar la API una vez.
let pathsPromise: Promise<string[]> | undefined;

export default {
  appDirectory: 'app',
  // Salida estática: las páginas públicas se prerenderizan; /admin funciona como SPA.
  ssr: false,
  // Rutas públicas (coinciden con el sitemap del backend) + un detalle por producto/artículo
  // si la API responde. Si no, el build NO falla: ver CLAUDE.md ("Datos y prerender").
  prerender: () => (pathsPromise ??= resolvePrerenderPaths({ apiUrl })),
} satisfies Config;
