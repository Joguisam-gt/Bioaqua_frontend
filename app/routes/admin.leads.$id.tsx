import { RequirePermission } from '~/auth/RequirePermission';
import { adminMeta } from '~/components/admin/adminMeta';
import { LeadDetailPage } from '~/components/admin/crm/LeadDetailPage';

export function meta() {
  return adminMeta('Ficha del prospecto');
}

export default function Page() {
  return (
    <RequirePermission permission="crm:access">
      <LeadDetailPage />
    </RequirePermission>
  );
}
