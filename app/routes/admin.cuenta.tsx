import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { changeOwnPassword } from '~/api/account';
import { useAuth } from '~/auth/AuthProvider';
import { ROLE_LABELS } from '~/auth/permissions';
import { adminMeta } from '~/components/admin/adminMeta';
import { GlobalError } from '~/components/forms/GlobalError';
import { Button } from '~/components/ui/button';
import { FormField } from '~/components/ui/form-field';
import { Input } from '~/components/ui/input';
import { describePasswordError } from '~/lib/authErrors';
import {
  changePasswordFormSchema,
  PASSWORD_MAX_BYTES,
  PASSWORD_MIN_LENGTH,
  type ChangePasswordFormValues,
} from '~/lib/schemas/auth';

export function meta() {
  return adminMeta('Mi cuenta');
}

function ChangePasswordForm({ email }: { email: string }) {
  const { passwordChanged } = useAuth();
  const [globalError, setGlobalError] = useState('');
  const form = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });
  const { register, handleSubmit, formState, setError } = form;
  const { errors, isSubmitting } = formState;

  const onValid = async ({ currentPassword, newPassword }: ChangePasswordFormValues) => {
    setGlobalError('');
    try {
      await changeOwnPassword({ currentPassword, newPassword });
    } catch (error) {
      const failure = describePasswordError(error);
      setGlobalError(failure.message);
      if (failure.field) {
        setError(
          failure.field,
          { type: 'server', message: failure.message },
          { shouldFocus: true },
        );
      }
      return;
    }
    // 204: el backend revocó TODAS las sesiones. Se limpia todo y la guarda lleva al login,
    // que explica lo ocurrido.
    passwordChanged();
  };

  return (
    <form
      onSubmit={handleSubmit(onValid)}
      noValidate
      aria-label="Cambiar contraseña"
      className="flex max-w-md flex-col gap-6"
    >
      <GlobalError message={globalError} />
      {/* Usuario oculto: ayuda al gestor de contraseñas a asociar la nueva con esta cuenta. */}
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <FormField label="Contraseña actual" required error={errors.currentPassword?.message}>
        {(a) => (
          <Input
            {...a}
            type="password"
            autoComplete="current-password"
            {...register('currentPassword')}
          />
        )}
      </FormField>
      <FormField
        label="Contraseña nueva"
        required
        hint={`Mínimo ${PASSWORD_MIN_LENGTH} caracteres y máximo ${PASSWORD_MAX_BYTES} bytes (las letras con tilde y los emojis ocupan más de uno).`}
        error={errors.newPassword?.message}
      >
        {(a) => (
          <Input {...a} type="password" autoComplete="new-password" {...register('newPassword')} />
        )}
      </FormField>
      <FormField
        label="Repite la contraseña nueva"
        required
        error={errors.confirmPassword?.message}
      >
        {(a) => (
          <Input
            {...a}
            type="password"
            autoComplete="new-password"
            {...register('confirmPassword')}
          />
        )}
      </FormField>
      <p className="text-sm text-muted">
        Al cambiarla se cerrarán todas tus sesiones, también esta, y tendrás que volver a entrar.
      </p>
      <Button type="submit" loading={isSubmitting} className="self-start">
        {isSubmitting ? 'Guardando…' : 'Cambiar contraseña'}
      </Button>
    </form>
  );
}

export default function AdminAccount() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <section aria-labelledby="titulo-cuenta">
      <p className="text-xs uppercase tracking-wide-nav text-muted">Mi cuenta</p>
      <h1 id="titulo-cuenta" className="mt-2 text-5xl">
        {user.fullName}
      </h1>
      <dl className="mt-6 grid max-w-md grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        <dt className="text-muted">Correo</dt>
        <dd className="break-all">{user.email}</dd>
        <dt className="text-muted">Rol</dt>
        <dd>{ROLE_LABELS[user.role]}</dd>
      </dl>
      <h2 className="mt-12 mb-6 text-3xl">Cambiar contraseña</h2>
      <ChangePasswordForm email={user.email} />
    </section>
  );
}
