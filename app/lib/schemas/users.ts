import { z } from 'zod';

import type { components } from '~/api/schema';
import { passwordPolicy } from '~/lib/schemas/auth';

/**
 * Espejo de `iam.validator.js` del backend (alta, renombrar, cambio de rol y restablecer contraseña).
 * Si cambian allí, cambiar aquí con los mismos límites y mensajes. La política de contraseña
 * (≥ 12 caracteres, ≤ 72 bytes UTF-8) es la de `~/lib/schemas/auth`.
 */
export const USER_ROLES = [
  'ADMIN',
  'MERCADEO',
  'VENTAS',
] as const satisfies readonly components['schemas']['Role'][];

export const ROLE_LABELS: Record<(typeof USER_ROLES)[number], string> = {
  ADMIN: 'Administrador',
  MERCADEO: 'Mercadeo',
  VENTAS: 'Ventas',
};

export const ROLE_DESCRIPTIONS: Record<(typeof USER_ROLES)[number], string> = {
  ADMIN: 'Acceso total, incluida la gestión de usuarios.',
  MERCADEO: 'Catálogo, blog y directorio de distribuidores.',
  VENTAS: 'CRM: su propia cartera de prospectos.',
};

const email = z
  .string({ error: 'El correo es obligatorio' })
  .trim()
  .toLowerCase()
  .max(254, 'El correo es demasiado largo')
  .pipe(z.email('Correo inválido'));

const roleField = z.enum(USER_ROLES, {
  error: `Rol inválido (${USER_ROLES.join(', ')})`,
});

const fullName = z
  .string({ error: 'El nombre es obligatorio' })
  .trim()
  .pipe(
    z
      .string()
      .min(2, 'El nombre debe tener al menos 2 caracteres')
      .max(120, 'El nombre es demasiado largo'),
  );

export const createUserFormSchema = z.object({
  fullName,
  email,
  role: roleField,
  password: passwordPolicy,
});

export type CreateUserInput = z.input<typeof createUserFormSchema>;
export type CreateUserValues = z.output<typeof createUserFormSchema>;
export const CREATE_USER_FIELDS = ['fullName', 'email', 'role', 'password'] as const;

export const renameUserFormSchema = z.object({ fullName });
export type RenameUserValues = z.output<typeof renameUserFormSchema>;

export const changeRoleFormSchema = z.object({ role: roleField });
export type ChangeRoleValues = z.output<typeof changeRoleFormSchema>;

export const resetPasswordFormSchema = z
  .object({
    newPassword: passwordPolicy,
    // Solo en el cliente (no viaja a la API).
    confirmPassword: z.string().min(1, 'Repite la contraseña nueva'),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ['confirmPassword'],
    error: 'Las contraseñas no coinciden',
  });
export type ResetPasswordValues = z.output<typeof resetPasswordFormSchema>;
