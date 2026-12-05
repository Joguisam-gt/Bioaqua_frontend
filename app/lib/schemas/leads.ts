import { z } from 'zod';

import type { components } from '~/api/schema';

/**
 * Esquemas de los formularios públicos. Reproducen `leadsGateway.validator.js` del backend
 * (campos, obligatoriedad, límites, formatos). Diferencias deliberadas:
 *  - Los opcionales vacíos ("") se tratan como ausentes (el backend hace lo mismo con los textos).
 *  - El teléfono opcional del contacto acepta "" (un input vacío nunca llega al backend).
 *  - El backend además quita etiquetas HTML (`sanitizeText`); aquí solo se recorta el espacio sobrante.
 */

export type DistributorLeadBody = components['schemas']['DistributorLeadRequest'];
export type ContactLeadBody = components['schemas']['ContactLeadRequest'];

const requiredText = (max: number, label: string) =>
  z
    .string({ error: `${label} es obligatorio` })
    .trim()
    .min(1, `${label} es obligatorio`)
    .max(max, `${label} es demasiado largo (máx. ${max})`);

const optionalText = (max: number, label: string) =>
  z
    .string({ error: `${label} debe ser texto` })
    .trim()
    .max(max, `${label} es demasiado largo (máx. ${max})`)
    .transform((v) => (v === '' ? undefined : v))
    .optional();

const email = z
  .string({ error: 'El correo es obligatorio' })
  .trim()
  .toLowerCase()
  .min(1, 'El correo es obligatorio')
  .pipe(z.string().max(254, 'El correo es demasiado largo').pipe(z.email('Correo inválido')));

// Dígitos, espacios, + y -; entre 8 y 15 dígitos (Guatemala usa 8).
const phone = z
  .string({ error: 'El teléfono es obligatorio' })
  .trim()
  .min(1, 'El teléfono es obligatorio')
  .max(30, 'El teléfono es demasiado largo')
  .regex(/^[\d\s+-]+$/, 'El teléfono solo admite dígitos, espacios, + y -')
  .refine(
    (v) => {
      const n = v.replace(/\D/g, '').length;
      return n >= 8 && n <= 15;
    },
    { error: 'El teléfono debe tener entre 8 y 15 dígitos' },
  );

const optionalPhone = z
  .string()
  .trim()
  .transform((v) => (v === '' ? undefined : v))
  .pipe(phone.optional())
  .optional();

const common = {
  fullName: requiredText(160, 'El nombre'),
  email,
  acceptsPrivacy: z.literal(true, { error: 'Debes aceptar el aviso de privacidad' }),
  turnstileToken: z
    .string({ error: 'El token anti-spam es obligatorio' })
    .min(1, 'El token anti-spam es obligatorio')
    .max(2048),
  // Honeypot: un humano nunca lo llena.
  website: z.string().max(500).optional(),
};

/** Cuerpo completo de `POST /leads/distributor` (igual que el backend). */
export const distributorLeadSchema = z.strictObject({
  ...common,
  phone,
  companyName: optionalText(160, 'La empresa'),
  department: requiredText(80, 'El departamento'),
  municipality: requiredText(80, 'El municipio'),
  businessType: requiredText(120, 'El tipo de negocio'),
  estimatedVolume: optionalText(120, 'El volumen estimado'),
  message: optionalText(2000, 'El mensaje'),
});

/** Cuerpo completo de `POST /leads/contact` (igual que el backend). */
export const contactLeadSchema = z.strictObject({
  ...common,
  phone: optionalPhone,
  message: requiredText(2000, 'El mensaje'),
});

// El token lo añade el envío (Turnstile), no es un campo del formulario.
export const distributorFormSchema = distributorLeadSchema.omit({ turnstileToken: true });
export const contactFormSchema = contactLeadSchema.omit({ turnstileToken: true });

export type DistributorFormInput = z.input<typeof distributorFormSchema>;
export type DistributorFormValues = z.output<typeof distributorFormSchema>;
export type ContactFormInput = z.input<typeof contactFormSchema>;
export type ContactFormValues = z.output<typeof contactFormSchema>;

/** Arma el cuerpo de la API; `satisfies` garantiza compatibilidad con `schema.d.ts`. */
export function toDistributorBody(
  values: DistributorFormValues,
  turnstileToken: string,
): DistributorLeadBody {
  return { ...values, website: values.website ?? '', turnstileToken } satisfies DistributorLeadBody;
}

export function toContactBody(values: ContactFormValues, turnstileToken: string): ContactLeadBody {
  return { ...values, website: values.website ?? '', turnstileToken } satisfies ContactLeadBody;
}

// Comprobación de tipos en compilación: la salida validada debe ser asignable al cuerpo del endpoint.
type Assert<T extends true> = T;
type _DistributorOk = Assert<
  z.output<typeof distributorLeadSchema> extends DistributorLeadBody ? true : false
>;
type _ContactOk = Assert<z.output<typeof contactLeadSchema> extends ContactLeadBody ? true : false>;
export type _TypeChecks = [_DistributorOk, _ContactOk];

/** Departamentos de Guatemala (el backend acepta cualquier texto ≤ 80). */
export const DEPARTMENTS = [
  'Alta Verapaz',
  'Baja Verapaz',
  'Chimaltenango',
  'Chiquimula',
  'El Progreso',
  'Escuintla',
  'Guatemala',
  'Huehuetenango',
  'Izabal',
  'Jalapa',
  'Jutiapa',
  'Petén',
  'Quetzaltenango',
  'Quiché',
  'Retalhuleu',
  'Sacatepéquez',
  'San Marcos',
  'Santa Rosa',
  'Sololá',
  'Suchitepéquez',
  'Totonicapán',
  'Zacapa',
] as const;
