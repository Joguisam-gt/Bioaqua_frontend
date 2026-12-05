import Image from '@tiptap/extension-image';
import Link from '@tiptap/extension-link';
import StarterKit from '@tiptap/starter-kit';

/**
 * Etiquetas que el sanitizador del backend conserva en el contenido del blog
 * (`OPCIONES_RICO.allowedTags` de `sanitize.util.js`). Debe coincidir con él: lo que el editor emita
 * fuera de esta lista se eliminaría al guardar. `editorExtensions.test.ts` comprueba que el HTML que
 * produce el editor siempre queda dentro.
 */
export const SANITIZER_ALLOWED_TAGS = [
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  'ul',
  'ol',
  'li',
  'h2',
  'h3',
  'h4',
  'blockquote',
  'a',
  'img',
  'hr',
  'code',
  'pre',
] as const;

/** El backend solo admite enlaces http, https y mailto (`allowedSchemes`). */
export const ALLOWED_LINK_PATTERN = /^(https?:\/\/|mailto:)/i;

export function isAllowedLink(url: string | undefined): boolean {
  return Boolean(url && ALLOWED_LINK_PATTERN.test(url.trim()));
}

/** Añade `https://` a un enlace sin esquema ("bioaqua.com" → "https://bioaqua.com"). */
export function normalizeLink(raw: string): string {
  const url = raw.trim();
  if (!url) return '';
  if (ALLOWED_LINK_PATTERN.test(url)) return url;
  if (/^[a-z][a-z0-9+.-]*:/i.test(url)) return url; // otro esquema (javascript:…): se rechazará
  return `https://${url.replace(/^\/+/, '')}`;
}

/**
 * Extensiones de Tiptap configuradas para producir solo HTML admitido:
 *  - Títulos h2–h4 (el h1 es el título del artículo).
 *  - Sin tachado (`<s>` no está permitido) ni resto de nodos fuera de la lista.
 *  - Subrayado sí (`<u>`), código y bloque de código (`<code>`, `<pre>`).
 *  - Enlaces solo http/https/mailto, con `rel="noopener noreferrer"` (el backend lo fuerza igual).
 *  - Imagen solo si `withImages` (el backend elimina las imágenes cuyo host no sea el de R2).
 */
export function createEditorExtensions({ withImages = false }: { withImages?: boolean } = {}) {
  return [
    StarterKit.configure({
      heading: { levels: [2, 3, 4] },
      strike: false,
      link: false,
    }),
    Link.configure({
      openOnClick: false,
      autolink: false,
      linkOnPaste: true,
      defaultProtocol: 'https',
      protocols: ['mailto'],
      isAllowedUri: (url) => isAllowedLink(url),
      HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank', class: null },
    }),
    ...(withImages ? [Image.configure({ inline: false, allowBase64: false })] : []),
  ];
}
