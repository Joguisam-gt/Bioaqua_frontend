import { z } from 'zod';

import type { components } from '~/api/schema';

/** Espejo de `distributors.validator.js` del backend (edición de la ficha). */
export type DistributorUpdateBody = components['schemas']['DistributorUpdate'];

const requiredText = (max: number, label: string) =>
  z
    .string({ error: `${label} es obligatorio` })
    .trim()
    .min(1, `${label} es obligatorio`)
    .max(max, `${label} es demasiado largo (máx. ${max})`);

// Dígitos, espacios, + y -; 8 a 15 dígitos. Vacío = borrar.
const phone = z
  .string({ error: 'El teléfono debe ser texto' })
  .trim()
  .max(30, 'El teléfono es demasiado largo')
  .refine(
    (v) => v === '' || /^[\d\s+-]+$/.test(v),
    'El teléfono solo admite dígitos, espacios, + y -',
  )
  .refine((v) => {
    if (v === '') return true;
    const n = v.replace(/\D/g, '').length;
    return n >= 8 && n <= 15;
  }, 'El teléfono debe tener entre 8 y 15 dígitos');

export const distributorFormSchema = z.object({
  businessName: requiredText(160, 'El nombre comercial'),
  department: requiredText(80, 'El departamento'),
  municipality: requiredText(80, 'El municipio'),
  address: z
    .string({ error: 'La dirección debe ser texto' })
    .trim()
    .max(250, 'La dirección es demasiado larga (máx. 250)'),
  phone,
  whatsapp: phone,
});

export type DistributorFormInput = z.input<typeof distributorFormSchema>;
export type DistributorFormValues = z.output<typeof distributorFormSchema>;

export const DISTRIBUTOR_FIELDS = [
  'businessName',
  'department',
  'municipality',
  'address',
  'phone',
  'whatsapp',
] as const;

export const toDistributorUpdateBody = (v: DistributorFormValues): DistributorUpdateBody => ({
  ...v,
});

/** Mensaje del backend al publicar sin teléfono ni WhatsApp, y cuándo avisarlo en la interfaz. */
export const INCOMPLETE_MESSAGE =
  'Para publicar la ficha hace falta al menos un teléfono o WhatsApp. Edítala y agrega uno.';

export const hasContact = (d: { phone?: string | null; whatsapp?: string | null }) =>
  Boolean(d.phone?.trim() || d.whatsapp?.trim());
