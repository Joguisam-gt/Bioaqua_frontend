import { RequirePermission } from '~/auth/RequirePermission';
import { adminMeta } from '~/components/admin/adminMeta';
import { ProductFormPage } from '~/components/admin/catalog/ProductFormPage';

export function meta() {
  return adminMeta('Editar producto');
}

export default function Page() {
  return (
    <RequirePermission permission="catalog:manage">
      <ProductFormPage />
    </RequirePermission>
  );
}
