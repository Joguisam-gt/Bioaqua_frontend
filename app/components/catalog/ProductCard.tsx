import { Link } from 'react-router';

import { cn } from '~/lib/utils';

export type ProductCardProps = {
  name: string;
  /** Nombre de la línea (`line.name` del producto público). */
  lineName: string;
  /** Presentación, p. ej. "30 ml". */
  presentation?: string;
  imageUrl?: string | null;
  /** Texto alternativo de la imagen (`images[].alt`); si falta se usa el nombre. */
  imageAlt?: string;
  available?: boolean;
  /** Si se indica, el nombre es un enlace que cubre toda la tarjeta. */
  href?: string;
  /** Para fondos oscuros. */
  tone?: 'light' | 'dark';
  className?: string;
};

export function ProductCard({
  name,
  lineName,
  presentation,
  imageUrl,
  imageAlt,
  available,
  href,
  tone = 'light',
  className,
}: ProductCardProps) {
  const dark = tone === 'dark';
  return (
    <article
      className={cn(
        'relative flex flex-col overflow-hidden border',
        dark ? 'border-ink-line bg-ink-surface text-ink-foreground' : 'border-line bg-surface',
        className,
      )}
    >
      <div className="aspect-4/3 w-full bg-linear-to-br from-[#e8dfcf] to-[#c9b48f]">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={imageAlt || name}
            loading="lazy"
            decoding="async"
            className="size-full object-cover"
          />
        ) : (
          <div data-testid="product-placeholder" aria-hidden="true" className="size-full" />
        )}
      </div>
      <div className="flex flex-col gap-1 p-4">
        <span className={cn('eyebrow', dark ? 'text-accent' : 'text-muted')}>{lineName}</span>
        <h3 className="font-display text-xl leading-tight font-medium">
          {href ? (
            <Link to={href} className="after:absolute after:inset-0">
              {name}
            </Link>
          ) : (
            name
          )}
        </h3>
        {(presentation || available !== undefined) && (
          <p className={cn('text-sm', dark ? 'text-ink-muted' : 'text-muted')}>
            {presentation}
            {presentation && available !== undefined && ' · '}
            {available !== undefined &&
              (available ? 'Disponible este mes' : 'No disponible este mes')}
          </p>
        )}
      </div>
    </article>
  );
}
