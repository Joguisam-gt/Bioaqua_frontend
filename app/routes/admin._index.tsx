import { Link } from 'react-router';

import { useAuth } from '~/auth/AuthProvider';
import { ROLE_LABELS } from '~/auth/permissions';
import { adminMeta } from '~/components/admin/adminMeta';
import { visibleNav } from '~/components/admin/adminNav';

export function meta() {
  return adminMeta('Inicio');
}

function greeting(date = new Date()): string {
  const h = date.getHours();
  if (h < 12) return 'Buenos días';
  if (h < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

export default function AdminHome() {
  const { user, hasPermission } = useAuth();
  if (!user) return null;
  const firstName = user.fullName.split(/\s+/)[0] ?? user.fullName;
  const shortcuts = visibleNav(hasPermission).filter((item) => item.to !== '/admin');

  return (
    <section aria-labelledby="titulo-inicio">
      <p className="text-xs uppercase tracking-wide-nav text-muted">{ROLE_LABELS[user.role]}</p>
      <h1 id="titulo-inicio" className="mt-2 text-5xl">
        {greeting()}, {firstName}
      </h1>
      <p className="mt-4 max-w-xl text-muted">Estas son las secciones disponibles para tu rol.</p>
      <ul className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {shortcuts.map((item) => (
          <li key={item.to}>
            <Link
              to={item.to}
              className="block h-full border border-line bg-surface p-6 transition-colors hover:border-ink"
            >
              <span className="block text-2xl">{item.label}</span>
              <span className="mt-2 block text-sm text-muted">{item.description}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
