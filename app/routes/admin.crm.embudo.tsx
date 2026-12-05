import { RequirePermission } from '~/auth/RequirePermission';
import { adminMeta } from '~/components/admin/adminMeta';
import { KanbanPage } from '~/components/admin/crm/KanbanPage';

export function meta() {
  return adminMeta('Embudo de distribuidores');
}

export default function Page() {
  return (
    <RequirePermission permission="crm:access">
      <KanbanPage />
    </RequirePermission>
  );
}
