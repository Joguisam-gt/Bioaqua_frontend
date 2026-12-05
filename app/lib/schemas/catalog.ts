import { z } from 'zod';

import type { components } from '~/api/schema';
import { slugify } from '~/lib/slug';

/**
 * Espejo de `catalog.validator.js` del backend (líneas y productos). Mismos límites y mensajes.
 * Diferencia deliberada: el backend además quita etiquetas HTML (`sanitizeText`); aquí solo se recorta.
 */
export const MAX_IMAGES = 8;
export const MAX_NEEDS = 20;
export const MAX_BULK_ITEMS = 500;

export type LineCreateBody = components['schemas']['LineCreate'];
export type LineUpdateBody = components['schemas']['LineUpdate'];
export type ProductCreateBody = components['schemas']['ProductCreate'];
export type ProductUpdateBody = components['schemas']['ProductUpdate'];

const text = (max: number, label: string) =>
  z
    .string({ error: `${label} debe ser texto` })
    .trim()
    .max(max, `${label} es demasiado largo (máx. ${max})`);

const requiredText = (max: number, label: string) =>
  z
    .string({ error: `${label} es obligatorio` })
    .trim()
    .min(1, `${label} es obligatorio`)
    .max(max, `${label} es demasiado largo (máx. ${max})`);

// ---------------------------------------------------------------- Líneas

export const lineFormSchema = z.object({
  name: requiredText(120, 'El nombre'),
  description: text(2000, 'La descripción'),
  sortOrder: z
    .string({ error: 'El orden debe ser un número' })
    .trim()
    .regex(/^-?\d+$/, 'El orden debe ser un número entero')
    .transform(Number)
    .pipe(
      z
        .number()
        .int()
        .min(-100000, 'El orden debe estar entre -100000 y 100000')
        .max(100000, 'El orden debe estar entre -100000 y 100000'),
    ),
  isActive: z.boolean(),
});

export type LineFormInput = z.input<typeof lineFormSchema>;
export type LineFormValues = z.output<typeof lineFormSchema>;

/** Creación: la descripción vacía se omite. Edición: vacía = borrar (el backend la guarda como null). */
export function toLineCreateBody(v: LineFormValues): LineCreateBody {
  return {
    name: v.name,
    ...(v.description ? { description: v.description } : {}),
    sortOrder: v.sortOrder,
    isActive: v.isActive,
  };
}

export function toLineUpdateBody(v: LineFormValues): LineUpdateBody {
  return { name: v.name, description: v.description, sortOrder: v.sortOrder, isActive: v.isActive };
}

// ---------------------------------------------------------------- Productos

/** Clave de R2 de una imagen de producto: `products/...` sin `..` ni `//`. */
export const PRODUCT_KEY_PATTERN = /^products\/[A-Za-z0-9._\-/]+$/;

export const imageKey = (prefix: 'products' | 'blog') =>
  z
    .string()
    .trim()
    .max(300)
    .regex(
      prefix === 'products' ? PRODUCT_KEY_PATTERN : /^blog\/[A-Za-z0-9._\-/]+$/,
      `La clave de la imagen debe empezar por "${prefix}/"`,
    )
    .refine((k) => !k.includes('..') && !k.includes('//'), { error: 'Clave de imagen inválida' });

export const needsSchema = z
  .array(
    z
      .string()
      .transform((v) => slugify(v))
      .pipe(z.string().min(1).max(60)),
    { error: 'Las necesidades deben ser una lista' },
  )
  .max(MAX_NEEDS, `Máximo ${MAX_NEEDS} necesidades`)
  .transform((arr) => [...new Set(arr)]);

export const productImageSchema = z.object({
  key: imageKey('products'),
  alt: text(200, 'El texto alternativo'),
});

export const productFormSchema = z.object({
  lineId: z.uuid('Elige una línea'),
  sku: z
    .string({ error: 'El SKU es obligatorio' })
    .trim()
    .min(1, 'El SKU es obligatorio')
    .max(60, 'El SKU es demasiado largo')
    .transform((v) => v.toUpperCase()),
  name: requiredText(160, 'El nombre'),
  shortDescription: text(500, 'La descripción corta'),
  benefits: text(4000, 'Los beneficios'),
  usageInstructions: text(4000, 'El modo de uso'),
  activeIngredients: text(4000, 'Los ingredientes activos'),
  needs: needsSchema,
  images: z.array(productImageSchema).max(MAX_IMAGES, `Máximo ${MAX_IMAGES} imágenes`),
});

export type ProductFormInput = z.input<typeof productFormSchema>;
export type ProductFormValues = z.output<typeof productFormSchema>;

export const PRODUCT_FIELDS = [
  'lineId',
  'sku',
  'name',
  'shortDescription',
  'benefits',
  'usageInstructions',
  'activeIngredients',
  'needs',
  'images',
] as const;

const optionalTexts = [
  'shortDescription',
  'benefits',
  'usageInstructions',
  'activeIngredients',
] as const;

/** Creación: los textos vacíos se omiten; `isAvailable` nace en false (se cambia aparte). */
export function toProductCreateBody(v: ProductFormValues): ProductCreateBody {
  const body: ProductCreateBody = {
    lineId: v.lineId,
    sku: v.sku,
    name: v.name,
    needs: v.needs,
    images: v.images,
    isAvailable: false,
  };
  for (const k of optionalTexts) if (v[k]) body[k] = v[k];
  return body;
}

/** Edición: se envía todo (texto vacío = borrar). La disponibilidad va por su endpoint. */
export function toProductUpdateBody(v: ProductFormValues): ProductUpdateBody {
  return {
    lineId: v.lineId,
    sku: v.sku,
    name: v.name,
    shortDescription: v.shortDescription,
    benefits: v.benefits,
    usageInstructions: v.usageInstructions,
    activeIngredients: v.activeIngredients,
    needs: v.needs,
    images: v.images,
  };
}
