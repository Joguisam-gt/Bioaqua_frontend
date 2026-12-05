import { RequirePermission } from '~/auth/RequirePermission';
import { adminMeta } from '~/components/admin/adminMeta';
import { DashboardPage } from '~/components/admin/crm/DashboardPage';

export function meta() {
  return adminMeta('Dashboard CRM');
}

export default function Page() {
  return (
    <RequirePermission permission="crm:access">
      <DashboardPage />
    </RequirePermission>
  );
}
