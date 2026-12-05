import { Link } from 'react-router';

import { Logo } from '~/components/brand/Logo';

const linkClass = 'text-sm underline-offset-4 hover:underline';

export function SiteFooter() {
  return (
    <footer className="dark-surface">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 md:grid-cols-[1.5fr_1fr_1fr] lg:px-10">
        <div className="flex flex-col gap-3">
          <Logo className="text-ink-foreground" />
          <p className="max-w-xs text-sm text-ink-muted">
            Belleza con precisión. Cuidado personal desde Guatemala.
          </p>
        </div>
        <nav aria-label="Explorar">
          <h2 className="eyebrow mb-3 font-sans text-accent">Explorar</h2>
          <ul className="flex flex-col gap-2">
            <li>
              <Link to="/productos" className={linkClass}>
                Productos
              </Link>
            </li>
            <li>
              <Link to="/blog" className={linkClass}>
                Blog
              </Link>
            </li>
            <li>
              <Link to="/distribuidores" className={linkClass}>
                Distribuidores
              </Link>
            </li>
          </ul>
        </nav>
        <nav aria-label="Legal">
          <h2 className="eyebrow mb-3 font-sans text-accent">Legal</h2>
          <ul className="flex flex-col gap-2">
            <li>
              <Link to="/privacidad" className={linkClass}>
                Política de privacidad
              </Link>
            </li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-ink-line px-6 py-5 text-center text-xs text-ink-muted">
        © {new Date().getFullYear()} Bioaqua. Todos los derechos reservados.
      </div>
    </footer>
  );
}
