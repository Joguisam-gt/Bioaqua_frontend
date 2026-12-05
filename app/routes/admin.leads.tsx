import { RequirePermission } from '~/auth/RequirePermission';
import { adminMeta } from '~/components/admin/adminMeta';
import { LeadsPage } from '~/components/admin/crm/LeadsPage';

export function meta() {
  return adminMeta('Leads');
}

export default function Page() {
  return (
    <RequirePermission permission="crm:access">
      <LeadsPage />
    </RequirePermission>
  );
}
