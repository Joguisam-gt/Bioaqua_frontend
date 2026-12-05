import { RequirePermission } from '~/auth/RequirePermission';
import { adminMeta } from '~/components/admin/adminMeta';
import { UsersPage } from '~/components/admin/users/UsersPage';

export function meta() {
  return adminMeta('Usuarios');
}

export default function Page() {
  return (
    <RequirePermission permission="users:manage">
      <UsersPage />
    </RequirePermission>
  );
}
