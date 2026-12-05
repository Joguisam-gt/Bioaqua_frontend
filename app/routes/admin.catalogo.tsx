import { RequirePermission } from '~/auth/RequirePermission';
import { adminMeta } from '~/components/admin/adminMeta';
import { ProductsPage } from '~/components/admin/catalog/ProductsPage';

export function meta() {
  return adminMeta('Catálogo');
}

export default function Page() {
  return (
    <RequirePermission permission="catalog:manage">
      <ProductsPage />
    </RequirePermission>
  );
}
