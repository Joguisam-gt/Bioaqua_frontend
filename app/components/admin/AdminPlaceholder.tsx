import type { Permission } from '~/auth/permissions';
import { RequirePermission } from '~/auth/RequirePermission';

/** Sección de una fase futura: ya protegida por su permiso, con contenido provisional. */
export function AdminPlaceholder({
  title,
  permission,
  phase,
  description,
}: {
  title: string;
  permission: Permission;
  phase: string;
  description: string;
}) {
  return (
    <RequirePermission permission={permission}>
      <section aria-labelledby="titulo-seccion">
        <p className="text-xs uppercase tracking-wide-nav text-muted">{phase}</p>
        <h1 id="titulo-seccion" className="mt-2 text-5xl">
          {title}
        </h1>
        <p className="mt-4 max-w-xl text-muted">{description}</p>
        <p className="mt-8 max-w-xl border border-line bg-surface p-6 text-sm">
          Esta sección está en construcción.
        </p>
      </section>
    </RequirePermission>
  );
}
