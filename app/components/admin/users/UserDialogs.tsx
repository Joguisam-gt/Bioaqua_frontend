import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useState, type ComponentProps, type FormEventHandler, type ReactNode } from 'react';
import {
  useForm,
  type FieldValues,
  type Path,
  type UseFormReturn,
} from 'react-hook-form';
import type { ZodType } from 'zod';

import {
  changeUserRole,
  changeUserStatus,
  createUser,
  renameUser,
  resetUserPassword,
  userKeys,
  type AdminUser,
} from '~/api/queries/admin/users';
import { ConfirmDialog } from '~/components/admin/ConfirmDialog';
import { useNotify } from '~/components/admin/notify';
import { GlobalError } from '~/components/forms/GlobalError';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '~/components/ui/alert-dialog';
import { Button } from '~/components/ui/button';
import { FormField } from '~/components/ui/form-field';
import { Input } from '~/components/ui/input';
import { Select } from '~/components/ui/select';
import { describeUserError } from '~/lib/userErrors';
import {
  CREATE_USER_FIELDS,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  USER_ROLES,
  changeRoleFormSchema,
  createUserFormSchema,
  renameUserFormSchema,
  resetPasswordFormSchema,
  type ChangeRoleValues,
  type CreateUserValues,
  type RenameUserValues,
  type ResetPasswordValues,
} from '~/lib/schemas/users';

/** Cierra sesión del usuario afectado: se avisa en los diálogos que lo provocan. */
export const SESSIONS_WARNING =
  'Esto cierra todas las sesiones abiertas de esa persona: tendrá que iniciar sesión de nuevo.';

/**
 * Formulario de un diálogo de usuarios: valida con el esquema (espejo del backend), envía, refresca
 * las consultas de usuarios (listado y selector de vendedores del CRM), avisa y cierra. Los errores de
 * la API se mapean a campos o a un aviso global.
 */
function useUserForm<I extends FieldValues, O>({
  schema,
  defaultValues,
  fields,
  action,
  submit,
  success,
  onClose,
}: {
  schema: ZodType<O, I>;
  defaultValues: I;
  fields: readonly string[];
  action: string;
  submit: (values: O) => Promise<unknown>;
  success: string;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const notify = useNotify();
  const [globalError, setGlobalError] = useState('');
  const form: UseFormReturn<I, unknown, O> = useForm<I, unknown, O>({
    resolver: zodResolver(schema),
    defaultValues: defaultValues as never,
  });

  const onValid = async (values: O) => {
    setGlobalError('');
    try {
      await submit(values);
    } catch (error) {
      const failure = describeUserError(error, fields, action);
      setGlobalError(failure.message);
      failure.fieldErrors.forEach((e, i) =>
        form.setError(
          e.field as Path<I>,
          { type: 'server', message: e.message },
          { shouldFocus: i === 0 },
        ),
      );
      return;
    }
    await queryClient.invalidateQueries({ queryKey: userKeys.all });
    notify(success);
    onClose();
  };

  return { form, globalError, onSubmit: form.handleSubmit(onValid) };
}

function DialogShell({
  title,
  description,
  submitLabel,
  busyLabel,
  onClose,
  isSubmitting,
  globalError,
  onSubmit,
  children,
}: {
  title: string;
  description: ReactNode;
  submitLabel: string;
  busyLabel: string;
  onClose: () => void;
  isSubmitting: boolean;
  globalError: string;
  onSubmit: FormEventHandler<HTMLFormElement>;
  children: ReactNode;
}) {
  return (
    <AlertDialog open onOpenChange={(open) => !open && !isSubmitting && onClose()}>
      <AlertDialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription asChild>
          <div>{description}</div>
        </AlertDialogDescription>
        <form
          onSubmit={(e) => void onSubmit(e)}
          noValidate
          aria-label={title}
          className="mt-5 flex flex-col gap-5"
        >
          <GlobalError message={globalError} />
          {children}
          <div className="flex flex-wrap justify-end gap-3">
            <Button type="button" variant="secondary" disabled={isSubmitting} onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" loading={isSubmitting}>
              {isSubmitting ? busyLabel : submitLabel}
            </Button>
          </div>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function RoleSelect(props: ComponentProps<typeof Select>) {
  return (
    <Select {...props}>
      {USER_ROLES.map((r) => (
        <option key={r} value={r}>
          {ROLE_LABELS[r]}
        </option>
      ))}
    </Select>
  );
}

export function CreateUserDialog({ onClose }: { onClose: () => void }) {
  const { form, globalError, onSubmit } = useUserForm<CreateUserValues, CreateUserValues>({
    schema: createUserFormSchema,
    defaultValues: { fullName: '', email: '', role: 'VENTAS', password: '' },
    fields: CREATE_USER_FIELDS,
    action: 'crear el usuario',
    submit: (v) => createUser(v),
    success: 'Usuario creado.',
    onClose,
  });
  const { register, formState, watch } = form;
  const { errors } = formState;
  const role = watch('role');
  return (
    <DialogShell
      title="Nuevo usuario"
      description="Crea una cuenta interna. Comparte la contraseña inicial por un canal seguro: la persona puede cambiarla en «Mi cuenta»."
      submitLabel="Crear usuario"
      busyLabel="Creando…"
      onClose={onClose}
      isSubmitting={formState.isSubmitting}
      globalError={globalError}
      onSubmit={onSubmit}
    >
      <FormField label="Nombre completo" required error={errors.fullName?.message}>
        {(a) => <Input {...a} maxLength={120} autoComplete="off" {...register('fullName')} />}
      </FormField>
      <FormField label="Correo" required error={errors.email?.message}>
        {(a) => (
          <Input {...a} type="email" maxLength={254} autoComplete="off" {...register('email')} />
        )}
      </FormField>
      <FormField
        label="Rol"
        required
        hint={ROLE_DESCRIPTIONS[role] ?? undefined}
        error={errors.role?.message}
      >
        {(a) => <RoleSelect {...a} {...register('role')} />}
      </FormField>
      <FormField
        label="Contraseña inicial"
        required
        hint="Mínimo 12 caracteres y máximo 72 bytes (los acentos y símbolos ocupan más de 1 byte)."
        error={errors.password?.message}
      >
        {(a) => <Input {...a} type="password" autoComplete="new-password" {...register('password')} />}
      </FormField>
    </DialogShell>
  );
}

export function RenameUserDialog({ user, onClose }: { user: AdminUser; onClose: () => void }) {
  const { form, globalError, onSubmit } = useUserForm<RenameUserValues, RenameUserValues>({
    schema: renameUserFormSchema,
    defaultValues: { fullName: user.fullName ?? '' },
    fields: ['fullName'],
    action: 'renombrar al usuario',
    submit: (v) => renameUser(user.id ?? '', v.fullName),
    success: 'Nombre actualizado.',
    onClose,
  });
  const { register, formState } = form;
  return (
    <DialogShell
      title="Cambiar nombre"
      description={`Nombre de la cuenta ${user.email}.`}
      submitLabel="Guardar"
      busyLabel="Guardando…"
      onClose={onClose}
      isSubmitting={formState.isSubmitting}
      globalError={globalError}
      onSubmit={onSubmit}
    >
      <FormField label="Nombre completo" required error={formState.errors.fullName?.message}>
        {(a) => <Input {...a} maxLength={120} autoComplete="off" {...register('fullName')} />}
      </FormField>
    </DialogShell>
  );
}

export function ChangeRoleDialog({ user, onClose }: { user: AdminUser; onClose: () => void }) {
  const { form, globalError, onSubmit } = useUserForm<ChangeRoleValues, ChangeRoleValues>({
    schema: changeRoleFormSchema,
    defaultValues: { role: user.role ?? 'VENTAS' },
    fields: ['role'],
    action: 'cambiar el rol',
    submit: (v) => changeUserRole(user.id ?? '', v.role),
    success: 'Rol actualizado.',
    onClose,
  });
  const { register, formState, watch } = form;
  const role = watch('role');
  return (
    <DialogShell
      title="Cambiar rol"
      description={`Rol de ${user.fullName}. El cambio aplica en su próxima renovación de sesión (hasta 15 minutos).`}
      submitLabel="Guardar rol"
      busyLabel="Guardando…"
      onClose={onClose}
      isSubmitting={formState.isSubmitting}
      globalError={globalError}
      onSubmit={onSubmit}
    >
      <FormField
        label="Rol"
        required
        hint={ROLE_DESCRIPTIONS[role] ?? undefined}
        error={formState.errors.role?.message}
      >
        {(a) => <RoleSelect {...a} {...register('role')} />}
      </FormField>
    </DialogShell>
  );
}

export function ResetPasswordDialog({
  user,
  onClose,
}: {
  user: AdminUser;
  onClose: () => void;
}) {
  const { form, globalError, onSubmit } = useUserForm<ResetPasswordValues, ResetPasswordValues>({
    schema: resetPasswordFormSchema,
    defaultValues: { newPassword: '', confirmPassword: '' },
    fields: ['newPassword'],
    action: 'restablecer la contraseña',
    submit: (v) => resetUserPassword(user.id ?? '', v.newPassword),
    success: `Contraseña de ${user.fullName} restablecida. Sus sesiones se cerraron.`,
    onClose,
  });
  const { register, formState } = form;
  const { errors } = formState;
  return (
    <DialogShell
      title="Restablecer contraseña"
      description={
        <>
          Define una contraseña nueva para {user.fullName}. {SESSIONS_WARNING}
        </>
      }
      submitLabel="Restablecer contraseña"
      busyLabel="Restableciendo…"
      onClose={onClose}
      isSubmitting={formState.isSubmitting}
      globalError={globalError}
      onSubmit={onSubmit}
    >
      <FormField
        label="Contraseña nueva"
        required
        hint="Mínimo 12 caracteres y máximo 72 bytes."
        error={errors.newPassword?.message}
      >
        {(a) => (
          <Input {...a} type="password" autoComplete="new-password" {...register('newPassword')} />
        )}
      </FormField>
      <FormField label="Repite la contraseña nueva" required error={errors.confirmPassword?.message}>
        {(a) => (
          <Input
            {...a}
            type="password"
            autoComplete="new-password"
            {...register('confirmPassword')}
          />
        )}
      </FormField>
    </DialogShell>
  );
}

/** Suspender o reactivar: confirmación simple (el error de la API se muestra en un aviso). */
export function ToggleStatusDialog({ user, onClose }: { user: AdminUser; onClose: () => void }) {
  const queryClient = useQueryClient();
  const notify = useNotify();
  const [busy, setBusy] = useState(false);
  const activate = user.isActive === false;

  const confirm = async () => {
    setBusy(true);
    try {
      await changeUserStatus(user.id ?? '', activate);
      await queryClient.invalidateQueries({ queryKey: userKeys.all });
      notify(activate ? `${user.fullName} fue reactivado.` : `${user.fullName} fue suspendido.`);
      onClose();
    } catch (error) {
      notify(describeUserError(error, [], activate ? 'reactivar la cuenta' : 'suspender la cuenta').message, 'error');
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      busy={busy}
      title={activate ? 'Reactivar usuario' : 'Suspender usuario'}
      description={
        activate ? (
          <p>
            {user.fullName} podrá iniciar sesión de nuevo con su contraseña actual.
          </p>
        ) : (
          <p>
            {user.fullName} no podrá iniciar sesión mientras esté suspendido. {SESSIONS_WARNING}
          </p>
        )
      }
      confirmLabel={activate ? 'Reactivar' : 'Suspender'}
      onConfirm={() => void confirm()}
    />
  );
}
