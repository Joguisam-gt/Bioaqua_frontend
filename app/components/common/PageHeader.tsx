import type { ReactNode } from 'react';

/** Cabecera de página pública: eyebrow, único h1 y texto de apoyo. */
export function PageHeader({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <header className="mx-auto max-w-7xl px-6 pt-14 pb-10 lg:px-10 lg:pt-20">
      {eyebrow && <p className="eyebrow mb-4 text-muted">{eyebrow}</p>}
      <h1 className="max-w-3xl text-5xl sm:text-6xl">{title}</h1>
      {children && <div className="mt-5 max-w-xl text-lg leading-relaxed">{children}</div>}
    </header>
  );
}
