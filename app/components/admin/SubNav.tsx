import { NavLink } from 'react-router';

import { cn } from '~/lib/utils';

/** Navegación secundaria dentro de una sección del panel. */
export function SubNav({
  label,
  items,
}: {
  label: string;
  items: ReadonlyArray<{ to: string; label: string; end?: boolean }>;
}) {
  return (
    <nav aria-label={label} className="mt-6 border-b border-line">
      <ul className="flex gap-6">
        {items.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'inline-block border-b-2 py-3 text-xs uppercase tracking-wide-nav',
                  isActive
                    ? 'border-ink text-foreground'
                    : 'border-transparent text-muted hover:text-foreground',
                )
              }
            >
              {item.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
