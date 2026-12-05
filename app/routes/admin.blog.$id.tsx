import { RequirePermission } from '~/auth/RequirePermission';
import { adminMeta } from '~/components/admin/adminMeta';
import { PostEditorPage } from '~/components/admin/blog/PostEditorPage';

export function meta() {
  return adminMeta('Editar artículo');
}

export default function Page() {
  return (
    <RequirePermission permission="blog:manage">
      <PostEditorPage />
    </RequirePermission>
  );
}
