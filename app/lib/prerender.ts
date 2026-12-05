/**
 * Resolución de rutas a prerenderizar. Sin dependencias del alias `~` porque lo importa
 * `react-router.config.ts` (se ejecuta en Node al arrancar build/dev).
 */

/** Slug "de relleno": mantiene prerenderizada la ruta dinámica cuando no hay API/datos. */
export const PRERENDER_PLACEHOLDER = '_';

export const STATIC_PRERENDER_PATHS = [
  '/',
  '/productos',
  '/blog',
  '/distribuidores',
  '/distribuidores/unirse',
  '/contacto',
  '/privacidad',
];

type FetchLike = (
  input: string,
  init?: { signal?: AbortSignal },
) => Promise<{
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}>;

type Options = {
  apiUrl?: string;
  fetchImpl?: FetchLike;
  warn?: (message: string) => void;
  timeoutMs?: number;
};

const MAX_PAGES = 50;

async function fetchSlugs(
  apiUrl: string,
  resource: 'catalog/products' | 'blog/posts',
  fetchImpl: FetchLike,
  timeoutMs: number,
): Promise<string[]> {
  const slugs: string[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const res = await fetchImpl(`${apiUrl}/api/v1/${resource}?page=${page}&limit=100`, {
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) throw new Error(`${resource}: HTTP ${res.status}`);
    const body = (await res.json()) as {
      data?: { slug?: string }[];
      meta?: { totalPages?: number };
    };
    for (const item of body.data ?? []) if (item.slug) slugs.push(item.slug);
    if (page >= (body.meta?.totalPages ?? 1)) break;
  }
  return slugs;
}

/**
 * Devuelve las rutas a prerenderizar: las estáticas más un detalle por cada producto y
 * artículo de la API. Si la API no responde NO falla: avisa y deja solo el slug de relleno
 * (esas páginas se resuelven en el cliente).
 */
export async function resolvePrerenderPaths(options: Options = {}): Promise<string[]> {
  const {
    apiUrl,
    fetchImpl = fetch as unknown as FetchLike,
    warn = (m) => console.warn(`[prerender] ${m}`),
    timeoutMs = 4000,
  } = options;

  let products: string[] = [];
  let posts: string[] = [];
  if (!apiUrl) {
    warn('Sin PRERENDER_API_URL ni VITE_API_URL: los detalles se resolverán en el cliente.');
  } else {
    const base = apiUrl.replace(/\/+$/, '');
    try {
      [products, posts] = await Promise.all([
        fetchSlugs(base, 'catalog/products', fetchImpl, timeoutMs),
        fetchSlugs(base, 'blog/posts', fetchImpl, timeoutMs),
      ]);
    } catch (error) {
      products = [];
      posts = [];
      warn(
        `API no disponible en ${base} (${error instanceof Error ? error.message : String(error)}). ` +
          'Se prerenderiza solo el armazón; los detalles funcionan en el cliente.',
      );
    }
  }

  const enc = encodeURIComponent;
  return [
    ...STATIC_PRERENDER_PATHS,
    ...(products.length ? products : [PRERENDER_PLACEHOLDER]).map((s) => `/productos/${enc(s)}`),
    ...(posts.length ? posts : [PRERENDER_PLACEHOLDER]).map((s) => `/blog/${enc(s)}`),
  ];
}
