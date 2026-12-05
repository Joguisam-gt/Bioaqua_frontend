import { RequirePermission } from '~/auth/RequirePermission';
import { adminMeta } from '~/components/admin/adminMeta';
import { DistributorsPage } from '~/components/admin/distributors/DistributorsPage';

export function meta() {
  return adminMeta('Distribuidores');
}

export default function Page() {
  return (
    <RequirePermission permission="distributors:manage">
      <DistributorsPage />
    </RequirePermission>
  );
}
