import { RequirePermission } from '~/auth/RequirePermission';
import { adminMeta } from '~/components/admin/adminMeta';
import { BlogListPage } from '~/components/admin/blog/BlogListPage';

export function meta() {
  return adminMeta('Blog');
}

export default function Page() {
  return (
    <RequirePermission permission="blog:manage">
      <BlogListPage />
    </RequirePermission>
  );
}
