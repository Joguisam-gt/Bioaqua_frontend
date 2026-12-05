import { LogOut, Menu, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router';

import { useAuth } from '~/auth/AuthProvider';
import { ROLE_LABELS } from '~/auth/permissions';
import { Logo } from '~/components/brand/Logo';
import { cn } from '~/lib/utils';

import { visibleNav } from './adminNav';

const navLink = ({ isActive }: { isActive: boolean }) =>
  cn(
    'block border-l-2 px-4 py-2.5 text-xs uppercase tracking-wide-nav transition-colors',
    isActive
      ? 'border-accent text-accent'
      : 'border-transparent text-ink-foreground hover:border-ink-muted',
  );

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const { hasPermission } = useAuth();
  return (
    <ul className="flex flex-col gap-1">
      {visibleNav(hasPermission).map((item) => (
        <li key={item.to}>
          <NavLink to={item.to} end={item.end} className={navLink} onClick={onNavigate}>
            {item.label}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

function UserBox() {
  const { user, logout } = useAuth();
  const [pending, setPending] = useState(false);
  if (!user) return null;
  return (
    <div className="border-t border-ink-line px-4 pt-5">
      <p className="truncate text-sm" title={user.email}>
        {user.fullName}
      </p>
      <p className="mt-1 text-xs text-ink-muted">{ROLE_LABELS[user.role]}</p>
      <button
        type="button"
        className="mt-4 inline-flex min-h-11 items-center gap-2 text-xs uppercase tracking-wide-nav text-ink-foreground underline-offset-4 hover:underline disabled:opacity-60"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          // La guarda del layout redirige al login cuando el estado pasa a `anonymous`.
          await logout();
        }}
      >
        <LogOut aria-hidden="true" className="size-4" />
        {pending ? 'Cerrando sesión…' : 'Cerrar sesión'}
      </button>
    </div>
  );
}

/** Armazón del panel: barra lateral (escritorio), menú desplegable (móvil) y contenido. */
export function AdminShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <div className="flex min-h-dvh flex-col bg-background md:flex-row">
      <a
        href="#contenido-admin"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-ink focus:px-4 focus:py-2 focus:text-background"
      >
        Saltar al contenido
      </a>

      <aside className="dark-surface hidden w-64 shrink-0 flex-col gap-8 py-8 md:flex">
        <Link to="/admin" aria-label="Panel Bioaqua, inicio" className="px-4">
          <Logo className="text-xl" />
          <span className="mt-1 block text-xs uppercase tracking-wide-nav text-ink-muted">
            Panel interno
          </span>
        </Link>
        <nav aria-label="Panel" className="flex-1">
          <NavList />
        </nav>
        <UserBox />
      </aside>

      <header className="dark-surface md:hidden">
        <div className="flex h-16 items-center justify-between px-4">
          <Link to="/admin" aria-label="Panel Bioaqua, inicio" onClick={close}>
            <Logo className="text-xl" />
          </Link>
          <button
            type="button"
            className="inline-flex size-11 items-center justify-center"
            aria-expanded={open}
            aria-controls="menu-panel-movil"
            aria-label={open ? 'Cerrar menú del panel' : 'Abrir menú del panel'}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
        </div>
        <div id="menu-panel-movil" hidden={!open} className="border-t border-ink-line pt-4 pb-6">
          <nav aria-label="Panel (móvil)">
            <NavList onNavigate={close} />
          </nav>
          <div className="mt-4">
            <UserBox />
          </div>
        </div>
      </header>

      <main id="contenido-admin" className="min-w-0 flex-1 px-6 py-10 lg:px-12">
        {children}
      </main>
    </div>
  );
}
