import { useCallback, useEffect, useRef } from 'react';
import { useBlocker } from 'react-router';

import { ConfirmDialog } from '~/components/admin/ConfirmDialog';

/**
 * Avisa antes de perder cambios sin guardar: bloquea la navegación interna (`useBlocker`, con un
 * diálogo accesible) y la recarga/cierre de la pestaña (`beforeunload`).
 * `allowNext()` se llama justo antes de navegar tras un guardado correcto.
 */
export function useUnsavedChangesGuard(dirty: boolean) {
  const bypass = useRef(false);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && !bypass.current && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      if (bypass.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const allowNext = useCallback(() => {
    bypass.current = true;
  }, []);

  const dialog = (
    <ConfirmDialog
      open={blocker.state === 'blocked'}
      onOpenChange={(open) => {
        if (!open && blocker.state === 'blocked') blocker.reset();
      }}
      title="Hay cambios sin guardar"
      description="Si sales ahora perderás lo que editaste. ¿Quieres salir de todos modos?"
      confirmLabel="Salir sin guardar"
      onConfirm={() => {
        if (blocker.state === 'blocked') blocker.proceed();
      }}
    />
  );

  return { dialog, allowNext };
}
