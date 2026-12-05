import { z } from 'zod';

/**
 * Espejo de `iam.validator.js` del backend (login y cambio de la propia contraseña).
 * Si cambian allí, cambiar aquí con los mismos límites y mensajes.
 */
export const PASSWORD_MIN_LENGTH = 12;
// bcrypt solo usa los primeros 72 bytes: el backend rechaza lo que exceda.
export const PASSWORD_MAX_BYTES = 72;

export const utf8Bytes = (value: string) => new TextEncoder().encode(value).length;

const email = z
  .string({ error: 'El correo es obligatorio' })
  .trim()
  .toLowerCase()
  .min(1, 'El correo es obligatorio')
  .max(254, 'El correo es demasiado largo')
  .pipe(z.email('Correo inválido'));

export const loginFormSchema = z.object({
  email,
  // En el login no se aplica la política (cuentas antiguas); solo el tope del backend.
  password: z
    .string({ error: 'La contraseña es obligatoria' })
    .min(1, 'La contraseña es obligatoria')
    .max(1024, 'La contraseña es demasiado larga'),
});

export type LoginFormInput = z.input<typeof loginFormSchema>;
export type LoginFormValues = z.output<typeof loginFormSchema>;

export const passwordPolicy = z
  .string({ error: 'La contraseña es obligatoria' })
  .min(PASSWORD_MIN_LENGTH, `La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres`)
  .refine((v) => utf8Bytes(v) <= PASSWORD_MAX_BYTES, {
    error: `La contraseña no puede superar ${PASSWORD_MAX_BYTES} bytes`,
  });

export const changePasswordFormSchema = z
  .object({
    currentPassword: z
      .string({ error: 'La contraseña actual es obligatoria' })
      .min(1, 'La contraseña actual es obligatoria')
      .max(1024, 'La contraseña es demasiado larga'),
    newPassword: passwordPolicy,
    // Solo en el cliente (no viaja a la API).
    confirmPassword: z.string().min(1, 'Repite la contraseña nueva'),
  })
  .refine((v) => v.currentPassword !== v.newPassword, {
    path: ['newPassword'],
    error: 'La contraseña nueva debe ser distinta de la actual',
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ['confirmPassword'],
    error: 'Las contraseñas no coinciden',
  });

export type ChangePasswordFormValues = z.output<typeof changePasswordFormSchema>;
