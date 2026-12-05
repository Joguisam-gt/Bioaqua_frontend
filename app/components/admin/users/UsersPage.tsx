import { useQuery } from '@tanstack/react-query';
import { UserPlus } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { usersQuery, type AdminUser } from '~/api/queries/admin/users';
import { useAuth } from '~/auth/AuthProvider';
import { AdminPageHeader } from '~/components/admin/AdminPageHeader';
import { DataTable, type Column } from '~/components/admin/DataTable';
import { EmptyState, ErrorState, LoadingBlock } from '~/components/common/states';
import { Pagination } from '~/components/common/Pagination';
import { Button } from '~/components/ui/button';
import { Select } from '~/components/ui/select';
import { buildUserParams, parseUserFilters } from '~/lib/adminFilters';
import { formatDateTime } from '~/lib/format';
import { ROLE_LABELS, USER_ROLES } from '~/lib/schemas/users';
import { cn } from '~/lib/utils';

import {
  ChangeRoleDialog,
  CreateUserDialog,
  RenameUserDialog,
  ResetPasswordDialog,
  ToggleStatusDialog,
} from './UserDialogs';

type DialogState =
  | { kind: 'create' }
  | { kind: 'rename' | 'role' | 'status' | 'password'; user: AdminUser };

function Badge({ children, tone }: { children: string; tone: 'neutral' | 'ok' | 'bad' }) {
  return (
    <span
      className={cn(
        'inline-block border px-2 py-0.5 text-xs uppercase tracking-wide-nav',
        tone === 'ok' && 'border-success text-success',
        tone === 'bad' && 'border-destructive text-destructive',
        tone === 'neutral' && 'border-input text-foreground',
      )}
    >
      {children}
    </span>
  );
}

function RowActions({
  user,
  isSelf,
  onOpen,
}: {
  user: AdminUser;
  isSelf: boolean;
  onOpen: (kind: 'rename' | 'role' | 'status' | 'password') => void;
}) {
  const noteId = `self-${user.id}`;
  const name = user.fullName ?? user.email ?? '';
  const describedBy = isSelf ? noteId : undefined;
  const btn = (
    kind: 'rename' | 'role' | 'status' | 'password',
    label: string,
    locked: boolean,
  ) => (
    <Button
      type="button"
      size="sm"
      variant="secondary"
      disabled={locked}
      aria-describedby={locked ? describedBy : undefined}
      onClick={() => onOpen(kind)}
    >
      {label}
      <span className="sr-only"> de {name}</span>
    </Button>
  );
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {btn('rename', 'Renombrar', false)}
        {btn('role', 'Cambiar rol', isSelf)}
        {btn('status', user.isActive === false ? 'Reactivar' : 'Suspender', isSelf)}
        {btn('password', 'Restablecer contraseña', isSelf)}
      </div>
      {isSelf && (
        <p id={noteId} className="max-w-xs text-xs text-muted">
          Es tu cuenta: no puedes cambiar tu rol, suspenderte ni restablecer tu contraseña desde
          aquí. Para la contraseña usa{' '}
          <Link to="/admin/cuenta" className="underline underline-offset-4">
            Mi cuenta
          </Link>
          .
        </p>
      )}
    </div>
  );
}

export function UsersPage() {
  const { user: me } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = parseUserFilters(searchParams);
  const list = useQuery(usersQuery(filters));
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const update = (patch: Parameters<typeof buildUserParams>[1]) =>
    setSearchParams(buildUserParams(filters, patch));
  const close = () => setDialog(null);

  const columns: Column<AdminUser>[] = [
    {
      key: 'name',
      header: 'Usuario',
      sortValue: (u) => u.fullName ?? '',
      cell: (u) => (
        <>
          <span className="font-medium">{u.fullName}</span>
          {u.id === me?.id && <span className="ml-2 text-xs text-muted">(tú)</span>}
          <span className="block text-muted">{u.email}</span>
        </>
      ),
    },
    {
      key: 'role',
      header: 'Rol',
      sortValue: (u) => u.role ?? '',
      cell: (u) => <Badge tone="neutral">{u.role ? ROLE_LABELS[u.role] : '—'}</Badge>,
    },
    {
      key: 'status',
      header: 'Estado',
      sortValue: (u) => (u.isActive ? 0 : 1),
      cell: (u) =>
        u.isActive === false ? (
          <Badge tone="bad">Suspendido</Badge>
        ) : (
          <Badge tone="ok">Activo</Badge>
        ),
    },
    {
      key: 'lastLogin',
      header: 'Último acceso',
      sortValue: (u) => u.lastLoginAt ?? '',
      cell: (u) => formatDateTime(u.lastLoginAt) || <span className="text-muted">Nunca</span>,
    },
    {
      key: 'actions',
      header: <span className="sr-only">Acciones</span>,
      cell: (u) => (
        <RowActions
          user={u}
          isSelf={u.id === me?.id}
          onOpen={(kind) => setDialog({ kind, user: u })}
        />
      ),
    },
  ];

  return (
    <section aria-labelledby="titulo-seccion">
      <AdminPageHeader
        eyebrow="Administración"
        title="Usuarios"
        description="Cuentas internas del panel: crea usuarios y gestiona su rol, estado y contraseña."
        actions={
          <Button type="button" onClick={() => setDialog({ kind: 'create' })}>
            <UserPlus aria-hidden="true" className="size-4" />
            Nuevo usuario
          </Button>
        }
      />

      <div className="mt-6 flex flex-wrap items-end gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="filtro-rol" className="text-sm">
            Rol
          </label>
          <Select
            id="filtro-rol"
            className="w-48"
            value={filters.role ?? ''}
            onChange={(e) => update({ role: (e.target.value || undefined) as typeof filters.role })}
          >
            <option value="">Todos</option>
            {USER_ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="filtro-estado" className="text-sm">
            Estado
          </label>
          <Select
            id="filtro-estado"
            className="w-48"
            value={filters.status ?? ''}
            onChange={(e) =>
              update({ status: (e.target.value || undefined) as typeof filters.status })
            }
          >
            <option value="">Todos</option>
            <option value="active">Activos</option>
            <option value="suspended">Suspendidos</option>
          </Select>
        </div>
      </div>

      <div className="mt-6">
        {list.isPending ? (
          <LoadingBlock label="Cargando usuarios…" />
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={() => void list.refetch()} />
        ) : list.data.data.length === 0 ? (
          <EmptyState title="No hay usuarios con estos filtros">
            Prueba quitar algún filtro o crea un usuario nuevo.
          </EmptyState>
        ) : (
          <>
            <DataTable
              caption={`Usuarios (${list.data.meta.total} en total)`}
              columns={columns}
              rows={list.data.data}
              getRowId={(u) => u.id ?? ''}
              busy={list.isPlaceholderData}
            />
            <Pagination
              page={list.data.meta.page}
              totalPages={list.data.meta.totalPages}
              hrefFor={(page) => `?${buildUserParams(filters, { page })}`}
            />
          </>
        )}
      </div>

      {dialog?.kind === 'create' && <CreateUserDialog onClose={close} />}
      {dialog?.kind === 'rename' && <RenameUserDialog user={dialog.user} onClose={close} />}
      {dialog?.kind === 'role' && <ChangeRoleDialog user={dialog.user} onClose={close} />}
      {dialog?.kind === 'status' && <ToggleStatusDialog user={dialog.user} onClose={close} />}
      {dialog?.kind === 'password' && <ResetPasswordDialog user={dialog.user} onClose={close} />}
    </section>
  );
}
