import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';

import type { Permission } from './permissions';
import {
  CHECKING_SNAPSHOT,
  session as defaultSession,
  type EndReason,
  type SessionManager,
  type SessionStatus,
  type SessionUser,
} from './session';

export type AuthContextValue = {
  status: SessionStatus;
  user: SessionUser | null;
  permissions: readonly Permission[];
  endReason: EndReason | null;
  hasPermission: (permission: Permission) => boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  /** Recupera la sesión en silencio (solo actúa en `checking`). La llaman las rutas de /admin. */
  bootstrap: () => Promise<void>;
  passwordChanged: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const getServerSnapshot = () => CHECKING_SNAPSHOT;

export function AuthProvider({
  children,
  session = defaultSession,
}: {
  children: ReactNode;
  session?: SessionManager;
}) {
  const queryClient = useQueryClient();
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot, getServerSnapshot);

  useEffect(() => {
    session.start();
    // Al terminar la sesión (o cambiar de usuario) no debe quedar en caché nada del usuario anterior.
    return session.onEnd(() => queryClient.clear());
  }, [session, queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status: snapshot.status,
      user: snapshot.user,
      permissions: snapshot.permissions,
      endReason: snapshot.endReason,
      hasPermission: (p) => snapshot.status === 'authenticated' && snapshot.permissions.includes(p),
      login: session.login,
      logout: session.logout,
      bootstrap: session.bootstrap,
      passwordChanged: session.passwordChanged,
    }),
    [snapshot, session],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>.');
  return ctx;
}
