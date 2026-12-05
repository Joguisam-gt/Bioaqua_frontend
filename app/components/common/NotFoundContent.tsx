import { Link } from 'react-router';

import { Button } from '~/components/ui/button';

type Props = { title?: string; message?: string; backTo?: string; backLabel?: string };

/** Contenido de 404 (un solo h1). Se usa dentro de `PublicLayout`. */
export function NotFoundContent({
  title = 'Página no encontrada',
  message = 'La página que buscas no existe o fue movida.',
  backTo = '/',
  backLabel = 'Volver al inicio',
}: Props) {
  return (
    <section className="mx-auto max-w-7xl px-6 py-24 lg:px-10">
      <p className="eyebrow mb-4 text-muted">Error 404</p>
      <h1 className="max-w-2xl text-5xl sm:text-6xl">{title}</h1>
      <p className="mt-5 max-w-md text-lg">{message}</p>
      <Button asChild className="mt-8">
        <Link to={backTo}>{backLabel}</Link>
      </Button>
    </section>
  );
}
