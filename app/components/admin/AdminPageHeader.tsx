import type { ReactNode } from 'react';

/** Cabecera de las páginas del panel: sobretítulo, h1, descripción y acciones. */
export function AdminPageHeader({
  eyebrow,
  title,
  description,
  actions,
  titleId = 'titulo-seccion',
}: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  titleId?: string;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="text-xs uppercase tracking-wide-nav text-muted">{eyebrow}</p>}
        <h1 id={titleId} className="mt-2 text-4xl sm:text-5xl">
          {title}
        </h1>
        {description && <p className="mt-3 max-w-xl text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </header>
  );
}
