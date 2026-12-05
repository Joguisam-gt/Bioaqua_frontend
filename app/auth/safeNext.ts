export const ADMIN_HOME = '/admin';
export const LOGIN_PATH = '/admin/login';

// Origen ficticio para resolver la ruta: si al resolverla cambia de origen, no es interna.
const BASE = 'http://interno.invalid';
const MAX_LENGTH = 2048;

/**
 * Valida el parámetro `next` del login (evita open redirect). Solo acepta rutas relativas internas
 * del panel (`/admin` o `/admin/...`), sin `//`, sin barras invertidas ni caracteres de control
 * (los navegadores eliminan tabuladores y saltos de línea, y `/\t/evil.com` acabaría en `//evil.com`).
 * Devuelve la ruta normalizada (sin `..`) o `fallback`.
 */
export function safeNext(raw: string | null | undefined, fallback: string = ADMIN_HOME): string {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > MAX_LENGTH) return fallback;
  if (!raw.startsWith('/') || raw.startsWith('//')) return fallback;
  // eslint-disable-next-line no-control-regex
  if (/[\\\u0000-\u001F\u007F]/.test(raw)) return fallback;

  let url: URL;
  try {
    url = new URL(raw, BASE);
  } catch {
    return fallback;
  }
  if (url.origin !== BASE) return fallback;

  const path = url.pathname;
  if (path.startsWith('//')) return fallback;
  if (path !== ADMIN_HOME && !path.startsWith(`${ADMIN_HOME}/`)) return fallback;
  // Volver al login tras iniciar sesión sería un bucle.
  if (path === LOGIN_PATH || path.startsWith(`${LOGIN_PATH}/`)) return fallback;
  return `${path}${url.search}${url.hash}`;
}

/** URL del login con `next` (solo si `next` es una ruta interna válida distinta del inicio). */
export function loginUrl(next?: string | null): string {
  const target = safeNext(next, '');
  if (!target || target === ADMIN_HOME) return LOGIN_PATH;
  return `${LOGIN_PATH}?${new URLSearchParams({ next: target }).toString()}`;
}
