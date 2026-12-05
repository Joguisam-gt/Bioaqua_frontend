import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate, useSearchParams } from 'react-router';

import { useAuth } from '~/auth/AuthProvider';
import { safeNext } from '~/auth/safeNext';
import type { EndReason } from '~/auth/session';
import { AdminLoading } from '~/components/admin/AdminLoading';
import { adminMeta, NoIndex } from '~/components/admin/adminMeta';
import { Logo } from '~/components/brand/Logo';
import { GlobalError } from '~/components/forms/GlobalError';
import { Button } from '~/components/ui/button';
import { FormField } from '~/components/ui/form-field';
import { Input } from '~/components/ui/input';
import { describeLoginError } from '~/lib/authErrors';
import { loginFormSchema, type LoginFormInput, type LoginFormValues } from '~/lib/schemas/auth';

export function meta() {
  return adminMeta('Iniciar sesión');
}

const END_MESSAGES: Partial<Record<EndReason, string>> = {
  expired: 'Tu sesión expiró. Inicia sesión de nuevo para continuar.',
  'remote-logout': 'Se cerró la sesión en otra pestaña.',
  'password-changed':
    'Tu contraseña se cambió. Por seguridad cerramos todas tus sesiones: inicia sesión con la contraseña nueva.',
  logout: 'Cerraste sesión.',
};

function LoginForm({ endReason }: { endReason: EndReason | null }) {
  const { login } = useAuth();
  const [globalError, setGlobalError] = useState('');
  const form = useForm<LoginFormInput, unknown, LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: '', password: '' },
  });
  const { register, handleSubmit, formState, resetField, setFocus } = form;
  const { errors, isSubmitting } = formState;
  const notice = endReason ? END_MESSAGES[endReason] : undefined;

  const onValid = async ({ email, password }: LoginFormValues) => {
    setGlobalError('');
    try {
      // Si va bien, el estado pasa a `authenticated` y la página redirige a `next`.
      await login(email, password);
    } catch (error) {
      setGlobalError(describeLoginError(error));
      resetField('password');
      setFocus('password');
    }
  };

  return (
    <form
      onSubmit={handleSubmit(onValid)}
      noValidate
      aria-label="Iniciar sesión"
      className="flex flex-col gap-6"
    >
      {notice && (
        <p role="status" className="border border-line bg-surface p-3 text-sm">
          {notice}
        </p>
      )}
      <GlobalError message={globalError} />
      <FormField label="Correo" required error={errors.email?.message}>
        {(a) => (
          <Input
            {...a}
            type="email"
            autoComplete="username"
            inputMode="email"
            spellCheck={false}
            {...register('email')}
          />
        )}
      </FormField>
      <FormField label="Contraseña" required error={errors.password?.message}>
        {(a) => (
          <Input {...a} type="password" autoComplete="current-password" {...register('password')} />
        )}
      </FormField>
      <Button type="submit" loading={isSubmitting} className="w-full">
        {isSubmitting ? 'Entrando…' : 'Entrar'}
      </Button>
    </form>
  );
}

export default function AdminLogin() {
  const { status, endReason, bootstrap } = useAuth();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));

  // Si ya hay sesión (cookie válida), se recupera en silencio y se salta el formulario.
  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  if (status === 'checking') {
    return (
      <>
        <NoIndex />
        <AdminLoading />
      </>
    );
  }
  if (status === 'authenticated') return <Navigate to={next} replace />;

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-6 py-12">
      <NoIndex />
      <main className="w-full max-w-md border border-line bg-surface p-8 sm:p-10">
        <Logo />
        <p className="mt-1 text-xs uppercase tracking-wide-nav text-muted">Panel interno</p>
        <h1 className="mt-8 text-4xl">Iniciar sesión</h1>
        <p className="mt-2 mb-8 text-sm text-muted">Acceso solo para el equipo de Bioaqua.</p>
        <LoginForm endReason={endReason} />
      </main>
    </div>
  );
}
