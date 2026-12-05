import { RequirePermission } from '~/auth/RequirePermission';
import { adminMeta } from '~/components/admin/adminMeta';
import { LinesPage } from '~/components/admin/catalog/LinesPage';

export function meta() {
  return adminMeta('Líneas');
}

export default function Page() {
  return (
    <RequirePermission permission="catalog:manage">
      <LinesPage />
    </RequirePermission>
  );
}
