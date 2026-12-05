import { z } from 'zod';

import type { components } from '~/api/schema';
import { imageKey } from '~/lib/schemas/catalog';
import { SLUG_PATTERN } from '~/lib/slug';

/** Espejo de `blog.validator.js` del backend. El HTML lo sanea el servidor (`sanitizeRichText`). */
export const MAX_TAGS = 10;
export const MAX_PRODUCTS = 10;
export const MAX_CONTENT_LENGTH = 200000;

export type PostCreateBody = components['schemas']['PostCreate'];
export type PostUpdateBody = components['schemas']['PostUpdate'];

const tags = z
  .array(
    z
      .string({ error: 'Cada etiqueta debe ser texto' })
      .trim()
      .toLowerCase()
      .min(1, 'La etiqueta no puede estar vacía')
      .max(40, 'La etiqueta es demasiado larga (máx. 40)'),
    { error: 'Las etiquetas deben ser una lista' },
  )
  .max(MAX_TAGS, `Máximo ${MAX_TAGS} etiquetas`)
  .transform((arr) => [...new Set(arr)]);

export const postFormSchema = z.object({
  title: z
    .string({ error: 'El título es obligatorio' })
    .trim()
    .min(3, 'El título debe tener al menos 3 caracteres')
    .max(200, 'El título es demasiado largo (máx. 200)'),
  // Vacío = sin extracto. Solo editable en el formulario; el slug solo mientras es borrador.
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(220)
    .refine(
      (v) => v === '' || SLUG_PATTERN.test(v),
      'Slug inválido (minúsculas, números y guiones)',
    ),
  excerpt: z
    .string({ error: 'El extracto debe ser texto' })
    .trim()
    .max(300, 'El extracto es demasiado largo (máx. 300)'),
  content: z
    .string({ error: 'El contenido es obligatorio' })
    .max(MAX_CONTENT_LENGTH, 'El contenido es demasiado largo')
    .refine((v) => hasContent(v), 'El contenido es obligatorio'),
  coverImageKey: imageKey('blog').nullable(),
  tags,
  productIds: z
    .array(z.uuid('Identificador inválido'))
    .max(MAX_PRODUCTS, `Máximo ${MAX_PRODUCTS} productos vinculados`)
    .refine((arr) => new Set(arr).size === arr.length, {
      error: 'Hay productos repetidos en la lista',
    }),
});

export type PostFormInput = z.input<typeof postFormSchema>;
export type PostFormValues = z.output<typeof postFormSchema>;

export const POST_FIELDS = [
  'title',
  'slug',
  'excerpt',
  'content',
  'coverImageKey',
  'tags',
  'productIds',
] as const;

/** ¿El HTML del editor tiene algo más que etiquetas vacías? (Tiptap vacío produce `<p></p>`.) */
export function hasContent(html: string): boolean {
  if (/<img\b/i.test(html) || /<hr\b/i.test(html)) return true;
  return (
    html
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/gi, ' ')
      .trim().length > 0
  );
}

export function toPostCreateBody(v: PostFormValues): PostCreateBody {
  return {
    title: v.title,
    ...(v.excerpt ? { excerpt: v.excerpt } : {}),
    content: v.content,
    coverImageKey: v.coverImageKey,
    tags: v.tags,
    productIds: v.productIds,
  };
}

/** `slug` solo se envía si cambió (y el backend lo rechaza con el artículo publicado). */
export function toPostUpdateBody(v: PostFormValues, current: { slug: string }): PostUpdateBody {
  return {
    title: v.title,
    excerpt: v.excerpt,
    content: v.content,
    coverImageKey: v.coverImageKey,
    tags: v.tags,
    productIds: v.productIds,
    ...(v.slug && v.slug !== current.slug ? { slug: v.slug } : {}),
  };
}
