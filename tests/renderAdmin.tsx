import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';

import { AuthProvider } from '~/auth/AuthProvider';
import type { SessionManager } from '~/auth/session';
import AdminHome from '~/routes/admin._index';
import AdminBlog from '~/routes/admin.blog';
import AdminPostEdit from '~/routes/admin.blog.$id';
import AdminPostNew from '~/routes/admin.blog.nuevo';
import AdminCatalog from '~/routes/admin.catalogo';
import AdminProductEdit from '~/routes/admin.catalogo.productos.$id';
import AdminCatalogLines from '~/routes/admin.catalogo.lineas';
import AdminProductNew from '~/routes/admin.catalogo.productos.nuevo';
import AdminDistributorEdit from '~/routes/admin.distribuidores.$id';
import AdminCrm from '~/routes/admin.crm';
import AdminAccount from '~/routes/admin.cuenta';
import AdminDesign from '~/routes/admin.design';
import AdminDistributors from '~/routes/admin.distribuidores';
import AdminLayout from '~/routes/admin.layout';
import AdminKanban from '~/routes/admin.crm.embudo';
import AdminLeads from '~/routes/admin.leads';
import AdminLeadDetail from '~/routes/admin.leads.$id';
import AdminLogin from '~/routes/admin.login';
import AdminUsers from '~/routes/admin.usuarios';

/** Rutas de /admin como en `app/routes.ts`, con router en memoria y la sesión indicada. */
export function renderAdmin(url: string, session: SessionManager) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [
      { path: '/admin/login', Component: AdminLogin },
      {
        Component: AdminLayout,
        children: [
          { path: '/admin', Component: AdminHome },
          { path: '/admin/cuenta', Component: AdminAccount },
          { path: '/admin/crm', Component: AdminCrm },
          { path: '/admin/crm/embudo', Component: AdminKanban },
          { path: '/admin/leads', Component: AdminLeads },
          { path: '/admin/leads/:id', Component: AdminLeadDetail },
          { path: '/admin/catalogo', Component: AdminCatalog },
          { path: '/admin/catalogo/lineas', Component: AdminCatalogLines },
          { path: '/admin/catalogo/productos/nuevo', Component: AdminProductNew },
          { path: '/admin/catalogo/productos/:id', Component: AdminProductEdit },
          { path: '/admin/blog', Component: AdminBlog },
          { path: '/admin/blog/nuevo', Component: AdminPostNew },
          { path: '/admin/blog/:id', Component: AdminPostEdit },
          { path: '/admin/distribuidores', Component: AdminDistributors },
          { path: '/admin/distribuidores/:id', Component: AdminDistributorEdit },
          { path: '/admin/usuarios', Component: AdminUsers },
          { path: '/admin/design', Component: AdminDesign },
        ],
      },
    ],
    { initialEntries: [url] },
  );
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider session={session}>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );
  return { ...utils, router, queryClient };
}
