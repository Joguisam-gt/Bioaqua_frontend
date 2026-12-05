import { env } from '~/config/env';

export const SITE_NAME = 'Bioaqua';

/** URL absoluta a partir de una ruta (`/productos`) usando `VITE_SITE_URL`. */
export function absoluteUrl(path: string, siteUrl: string = env.siteUrl): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${siteUrl.replace(/\/+$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
}

/** Recorta a un largo razonable para meta description sin cortar palabras. */
export function truncate(text: string | null | undefined, max = 160): string {
  const t = (text ?? '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 40)).trimEnd()}…`;
}

/** Quita etiquetas HTML (para extractos a partir de contenido saneado). */
export function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

type MetaInput = {
  title: string;
  description: string;
  path: string;
  image?: string | null;
  type?: 'website' | 'article' | 'product';
  noindex?: boolean;
};

/** Meta de ruta: title, description, canonical y Open Graph. */
export function buildMeta({
  title,
  description,
  path,
  image,
  type = 'website',
  noindex,
}: MetaInput) {
  const url = absoluteUrl(path);
  const fullTitle = title.includes(SITE_NAME) ? title : `${title} | ${SITE_NAME}`;
  const desc = truncate(description);
  return [
    { title: fullTitle },
    { name: 'description', content: desc },
    ...(noindex ? [{ name: 'robots', content: 'noindex' }] : []),
    { tagName: 'link', rel: 'canonical', href: url },
    { property: 'og:site_name', content: SITE_NAME },
    { property: 'og:locale', content: 'es_GT' },
    { property: 'og:type', content: type === 'product' ? 'website' : type },
    { property: 'og:title', content: fullTitle },
    { property: 'og:description', content: desc },
    { property: 'og:url', content: url },
    ...(image ? [{ property: 'og:image', content: image }] : []),
    { name: 'twitter:card', content: image ? 'summary_large_image' : 'summary' },
  ];
}

export type Crumb = { name: string; path: string };

export const breadcrumbLd = (crumbs: Crumb[]) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: crumbs.map((c, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: c.name,
    item: absoluteUrl(c.path),
  })),
});

export const organizationLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: SITE_NAME,
  url: absoluteUrl('/'),
  areaServed: 'GT',
});

type ProductLdInput = {
  slug: string;
  name: string;
  description?: string | null;
  sku?: string;
  brandLine?: string;
  images: string[];
};

/** Product sin `offers`: la API no entrega precio. */
export const productLd = (p: ProductLdInput) => ({
  '@context': 'https://schema.org',
  '@type': 'Product',
  name: p.name,
  url: absoluteUrl(`/productos/${p.slug}`),
  brand: { '@type': 'Brand', name: SITE_NAME },
  ...(p.description ? { description: p.description } : {}),
  ...(p.sku ? { sku: p.sku } : {}),
  ...(p.brandLine ? { category: p.brandLine } : {}),
  ...(p.images.length ? { image: p.images } : {}),
});

type PostLdInput = {
  slug: string;
  title: string;
  description?: string | null;
  image?: string | null;
  publishedAt?: string | null;
};

export const blogPostingLd = (p: PostLdInput) => ({
  '@context': 'https://schema.org',
  '@type': 'BlogPosting',
  headline: p.title,
  url: absoluteUrl(`/blog/${p.slug}`),
  mainEntityOfPage: absoluteUrl(`/blog/${p.slug}`),
  ...(p.description ? { description: p.description } : {}),
  ...(p.image ? { image: [p.image] } : {}),
  ...(p.publishedAt ? { datePublished: p.publishedAt } : {}),
  author: { '@type': 'Organization', name: SITE_NAME },
  publisher: { '@type': 'Organization', name: SITE_NAME },
});
