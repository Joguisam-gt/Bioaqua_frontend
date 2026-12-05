import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';

import { useAuth } from '~/auth/AuthProvider';
import { LOGIN_PATH, loginUrl } from '~/auth/safeNext';
import { AdminLoading } from '~/components/admin/AdminLoading';
import { NoIndex } from '~/components/admin/adminMeta';
import { AdminShell } from '~/components/admin/AdminShell';
import { NotifyProvider } from '~/components/admin/notify';

/**
 * Layout protegido de /admin (SPA, no se prerenderiza):
 * - `checking`: intento silencioso de refresh y pantalla de carga (sin parpadeo del login).
 * - `anonymous`: al login, con `next` = ruta actual salvo si el usuario cerró sesión o cambió la contraseña.
 * - `authenticated`: armazón con menú según permisos.
 */
export default function AdminLayout() {
  const { status, endReason, bootstrap } = useAuth();
  const location = useLocation();

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  if (status === 'checking') {
    return (
      <>
        <NoIndex />
        <AdminLoading />
      </>
    );
  }

  if (status === 'anonymous') {
    const keepNext = endReason !== 'logout' && endReason !== 'password-changed';
    const to = keepNext ? loginUrl(`${location.pathname}${location.search}`) : LOGIN_PATH;
    return <Navigate to={to} replace />;
  }

  return (
    <>
      <NoIndex />
      <NotifyProvider>
        <AdminShell>
          <Outlet />
        </AdminShell>
      </NotifyProvider>
    </>
  );
}
