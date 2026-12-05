import { RequirePermission } from '~/auth/RequirePermission';
import { adminMeta } from '~/components/admin/adminMeta';
import { DistributorEditPage } from '~/components/admin/distributors/DistributorEditPage';

export function meta() {
  return adminMeta('Editar distribuidor');
}

export default function Page() {
  return (
    <RequirePermission permission="distributors:manage">
      <DistributorEditPage />
    </RequirePermission>
  );
}
