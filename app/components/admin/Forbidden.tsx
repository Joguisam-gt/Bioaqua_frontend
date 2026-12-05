import { Link } from 'react-router';

import { Button } from '~/components/ui/button';

/** Página 403: el usuario tiene sesión pero su rol no incluye el permiso. */
export function Forbidden() {
  return (
    <section aria-labelledby="titulo-403" className="max-w-xl border border-line bg-surface p-8">
      <p className="text-xs uppercase tracking-wide-nav text-muted">Error 403</p>
      <h1 id="titulo-403" className="mt-2 text-4xl">
        No tienes acceso a esta sección
      </h1>
      <p className="mt-4 text-muted">
        Tu rol no incluye permiso para ver esta página. Si crees que es un error, pide a un
        administrador que revise tu cuenta.
      </p>
      <Button asChild variant="secondary" className="mt-6">
        <Link to="/admin">Volver al inicio del panel</Link>
      </Button>
    </section>
  );
}
