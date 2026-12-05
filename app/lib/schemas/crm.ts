import { z } from 'zod';

import type { components } from '~/api/schema';
import { ACTIVITY_TYPES } from '~/lib/funnel';

/** Espejo de `crm.validator.js` del backend (edición de la ficha 360 y bitácora). */
export type LeadUpdateBody = components['schemas']['LeadUpdate'];

const requiredText = (max: number, label: string) =>
  z
    .string({ error: `${label} es obligatorio` })
    .trim()
    .min(1, `${label} es obligatorio`)
    .max(max, `${label} es demasiado largo (máx. ${max})`);

const optionalText = (max: number, label: string) =>
  z.string({ error: `${label} debe ser texto` }).trim().max(max, `${label} es demasiado largo (máx. ${max})`);

// Dígitos, espacios, + y -; 8 a 15 dígitos. Vacío = borrar.
const phone = z
  .string({ error: 'El teléfono debe ser texto' })
  .trim()
  .max(30, 'El teléfono es demasiado largo')
  .refine((v) => v === '' || /^[\d\s+-]+$/.test(v), 'El teléfono solo admite dígitos, espacios, + y -')
  .refine((v) => {
    if (v === '') return true;
    const n = v.replace(/\D/g, '').length;
    return n >= 8 && n <= 15;
  }, 'El teléfono debe tener entre 8 y 15 dígitos');

export const leadFormSchema = z.object({
  fullName: requiredText(160, 'El nombre'),
  email: z
    .string({ error: 'El correo es obligatorio' })
    .trim()
    .min(1, 'El correo es obligatorio')
    .max(254, 'El correo es demasiado largo')
    .pipe(z.email('Correo inválido')),
  phone,
  companyName: optionalText(160, 'La empresa'),
  department: optionalText(80, 'El departamento'),
  municipality: optionalText(80, 'El municipio'),
  businessType: optionalText(120, 'El tipo de negocio'),
  estimatedVolume: optionalText(120, 'El volumen estimado'),
  legalName: optionalText(200, 'La razón social'),
  nit: optionalText(40, 'El NIT'),
});

export type LeadFormInput = z.input<typeof leadFormSchema>;
export type LeadFormValues = z.output<typeof leadFormSchema>;

export const LEAD_FIELDS = [
  'fullName',
  'email',
  'phone',
  'companyName',
  'department',
  'municipality',
  'businessType',
  'estimatedVolume',
  'legalName',
  'nit',
] as const satisfies readonly (keyof LeadFormValues)[];

/** El PATCH exige al menos un campo y borra con cadena vacía: se envía solo lo que cambió. */
export function toLeadUpdateBody(
  values: LeadFormValues,
  original: LeadFormValues,
): LeadUpdateBody {
  const body: LeadUpdateBody = {};
  for (const key of LEAD_FIELDS) {
    if (values[key] !== original[key]) body[key] = values[key];
  }
  return body;
}

export const activityFormSchema = z.object({
  type: z.enum(ACTIVITY_TYPES, { error: 'Elige el tipo de actividad' }),
  note: requiredText(2000, 'La nota'),
});
export type ActivityFormInput = z.input<typeof activityFormSchema>;
export type ActivityFormValues = z.output<typeof activityFormSchema>;
