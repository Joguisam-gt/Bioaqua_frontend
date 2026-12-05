import type { ReactNode } from 'react';

import { ApiError } from '~/api/errors';
import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';

export function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <ul
      aria-hidden="true"
      data-testid="skeleton"
      className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
    >
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="border border-line bg-surface">
          <div className="skeleton aspect-4/3" />
          <div className="flex flex-col gap-2 p-4">
            <div className="skeleton h-3 w-1/3" />
            <div className="skeleton h-6 w-3/4" />
            <div className="skeleton h-3 w-1/2" />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function EmptyState({
  title,
  children,
  className,
}: {
  title: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('border border-line bg-surface p-8', className)}>
      <h2 className="text-2xl">{title}</h2>
      {children && <div className="mt-3 text-muted">{children}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const message =
    error instanceof ApiError ? error.message : 'Ocurrió un error inesperado. Inténtalo de nuevo.';
  return (
    <div role="alert" className="border border-destructive bg-surface p-8">
      <h2 className="text-2xl">No pudimos cargar la información</h2>
      <p className="mt-3 text-muted">{message}</p>
      {onRetry && (
        <Button type="button" variant="secondary" className="mt-5" onClick={onRetry}>
          Reintentar
        </Button>
      )}
    </div>
  );
}

/** Marcador de carga de una región del panel (anunciado por lectores de pantalla). */
export function LoadingBlock({ label = 'Cargando…' }: { label?: string }) {
  return (
    <div role="status" className="border border-line bg-surface p-8 text-muted">
      <span className="skeleton mb-3 block h-4 w-1/3" aria-hidden="true" />
      <span className="skeleton block h-4 w-2/3" aria-hidden="true" />
      <span className="sr-only">{label}</span>
      <span aria-hidden="true" className="mt-4 block text-sm">
        {label}
      </span>
    </div>
  );
}
