import { SubNav } from '~/components/admin/SubNav';

export function CatalogSubNav() {
  return (
    <SubNav
      label="Secciones del catálogo"
      items={[
        { to: '/admin/catalogo', label: 'Productos', end: true },
        { to: '/admin/catalogo/lineas', label: 'Líneas' },
      ]}
    />
  );
}
