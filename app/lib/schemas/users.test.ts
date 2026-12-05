import { describe, expect, it } from 'vitest';

import {
  changeRoleFormSchema,
  createUserFormSchema,
  renameUserFormSchema,
  resetPasswordFormSchema,
} from './users';

const valid = {
  fullName: '  Ana Pérez ',
  email: ' ANA@Bioaqua.TEST ',
  role: 'VENTAS',
  password: 'una-clave-larga-1',
};

const firstError = (r: { success: boolean; error?: { issues: { message: string }[] } }) =>
  r.error?.issues[0]?.message;

describe('createUserFormSchema (espejo de createUserSchema)', () => {
  it('normaliza nombre (trim) y correo (trim + minúsculas)', () => {
    const r = createUserFormSchema.parse(valid);
    expect(r.fullName).toBe('Ana Pérez');
    expect(r.email).toBe('ana@bioaqua.test');
  });

  it('nombre: mínimo 2 y máximo 120 con los mensajes del backend', () => {
    expect(firstError(createUserFormSchema.safeParse({ ...valid, fullName: ' A ' }))).toBe(
      'El nombre debe tener al menos 2 caracteres',
    );
    expect(createUserFormSchema.safeParse({ ...valid, fullName: 'a'.repeat(120) }).success).toBe(true);
    expect(firstError(createUserFormSchema.safeParse({ ...valid, fullName: 'a'.repeat(121) }))).toBe(
      'El nombre es demasiado largo',
    );
  });

  it('correo: inválido y demasiado largo', () => {
    expect(firstError(createUserFormSchema.safeParse({ ...valid, email: 'no-es-correo' }))).toBe(
      'Correo inválido',
    );
    const largo = `${'a'.repeat(250)}@b.co`;
    expect(firstError(createUserFormSchema.safeParse({ ...valid, email: largo }))).toBe(
      'El correo es demasiado largo',
    );
  });

  it('rol: solo ADMIN, MERCADEO o VENTAS', () => {
    expect(firstError(createUserFormSchema.safeParse({ ...valid, role: 'ROOT' }))).toBe(
      'Rol inválido (ADMIN, MERCADEO, VENTAS)',
    );
  });

  it('contraseña: 12 caracteres mínimo', () => {
    expect(firstError(createUserFormSchema.safeParse({ ...valid, password: 'a'.repeat(11) }))).toBe(
      'La contraseña debe tener al menos 12 caracteres',
    );
    expect(createUserFormSchema.safeParse({ ...valid, password: 'a'.repeat(12) }).success).toBe(true);
  });

  it('contraseña: 72 bytes exactos pasan; 73 no (aunque tenga menos de 72 caracteres)', () => {
    expect(createUserFormSchema.safeParse({ ...valid, password: 'a'.repeat(72) }).success).toBe(true);
    expect(
      firstError(createUserFormSchema.safeParse({ ...valid, password: 'a'.repeat(73) })),
    ).toBe('La contraseña no puede superar 72 bytes');
    // 'ñ' ocupa 2 bytes: 36 → 72 bytes (ok); 37 → 74 bytes (rechazada con solo 37 caracteres).
    expect(createUserFormSchema.safeParse({ ...valid, password: 'ñ'.repeat(36) }).success).toBe(true);
    expect(
      firstError(createUserFormSchema.safeParse({ ...valid, password: 'ñ'.repeat(37) })),
    ).toBe('La contraseña no puede superar 72 bytes');
    // El emoji ocupa 4 bytes: 18 → 72; 19 → 76.
    expect(createUserFormSchema.safeParse({ ...valid, password: '😀'.repeat(18) }).success).toBe(true);
    expect(createUserFormSchema.safeParse({ ...valid, password: '😀'.repeat(19) }).success).toBe(false);
  });
});

describe('renombrar, cambiar rol y restablecer', () => {
  it('renameUserFormSchema aplica los mismos límites de nombre', () => {
    expect(renameUserFormSchema.parse({ fullName: ' Luis ' }).fullName).toBe('Luis');
    expect(renameUserFormSchema.safeParse({ fullName: 'x' }).success).toBe(false);
  });

  it('changeRoleFormSchema rechaza roles desconocidos', () => {
    expect(changeRoleFormSchema.safeParse({ role: 'MERCADEO' }).success).toBe(true);
    expect(changeRoleFormSchema.safeParse({ role: 'admin' }).success).toBe(false);
  });

  it('resetPasswordFormSchema: política de contraseña y confirmación solo del cliente', () => {
    const ok = { newPassword: 'clave-nueva-123', confirmPassword: 'clave-nueva-123' };
    expect(resetPasswordFormSchema.safeParse(ok).success).toBe(true);
    expect(firstError(resetPasswordFormSchema.safeParse({ ...ok, confirmPassword: 'otra' }))).toBe(
      'Las contraseñas no coinciden',
    );
    expect(
      resetPasswordFormSchema.safeParse({ newPassword: 'ñ'.repeat(37), confirmPassword: 'ñ'.repeat(37) })
        .success,
    ).toBe(false);
  });
});
