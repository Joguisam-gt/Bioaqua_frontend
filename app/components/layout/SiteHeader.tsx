import { LogIn, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink } from 'react-router';

import { Logo } from '~/components/brand/Logo';
import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';

const NAV = [
  { to: '/productos', label: 'Productos' },
  { to: '/blog', label: 'Blog' },
  { to: '/distribuidores', label: 'Distribuidores' },
];

const navLink = ({ isActive }: { isActive: boolean }) =>
  cn(
    'text-xs uppercase tracking-wide-nav underline-offset-8 hover:underline',
    isActive && 'underline',
  );

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="border-b border-line bg-background">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6 lg:px-10">
        <Link to="/" aria-label="Bioaqua, inicio" onClick={() => setOpen(false)}>
          <Logo />
        </Link>
        <nav aria-label="Principal" className="hidden items-center gap-8 md:flex">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} className={navLink}>
              {item.label}
            </NavLink>
          ))}
          <Button asChild size="sm">
            <Link to="/distribuidores/unirse">Quiero ser distribuidor</Link>
          </Button>
          <Button asChild size="sm" variant="secondary">
            <Link to="/admin/login">
              <LogIn aria-hidden="true" className="size-4" />
              Iniciar sesión
            </Link>
          </Button>
        </nav>
        <button
          type="button"
          className="inline-flex size-11 items-center justify-center md:hidden"
          aria-expanded={open}
          aria-controls="menu-movil"
          aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </div>
      <nav
        id="menu-movil"
        aria-label="Principal (móvil)"
        hidden={!open}
        className="border-t border-line bg-background px-6 pb-6 md:hidden"
      >
        <ul className="flex flex-col">
          {NAV.map((item) => (
            <li key={item.to} className="border-b border-line">
              <NavLink
                to={item.to}
                className={(s) => cn(navLink(s), 'block py-4')}
                onClick={() => setOpen(false)}
              >
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
        <Button asChild className="mt-6 w-full">
          <Link to="/distribuidores/unirse" onClick={() => setOpen(false)}>
            Quiero ser distribuidor
          </Link>
        </Button>
        <Button asChild variant="secondary" className="mt-3 w-full">
          <Link to="/admin/login" onClick={() => setOpen(false)}>
            <LogIn aria-hidden="true" className="size-4" />
            Iniciar sesión
          </Link>
        </Button>
      </nav>
    </header>
  );
}
