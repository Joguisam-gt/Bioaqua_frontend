import { Logo } from '~/components/brand/Logo';

/** Pantalla mientras se verifica la sesión (estado `checking`): evita el parpadeo del login. */
export function AdminLoading({ label = 'Verificando tu sesión…' }: { label?: string }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-background px-6">
      <Logo />
      <p role="status" aria-live="polite" className="text-sm text-muted">
        {label}
      </p>
    </div>
  );
}
