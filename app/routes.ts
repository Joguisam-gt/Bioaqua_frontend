import { index, layout, route, type RouteConfig } from '@react-router/dev/routes';

export default [
  index('routes/home.tsx'),
  route('productos', 'routes/productos.tsx'),
  route('productos/:slug', 'routes/productos.$slug.tsx'),
  route('blog', 'routes/blog.tsx'),
  route('blog/:slug', 'routes/blog.$slug.tsx'),
  route('distribuidores', 'routes/distribuidores.tsx'),
  route('distribuidores/unirse', 'routes/distribuidores.unirse.tsx'),
  route('contacto', 'routes/contacto.tsx'),
  route('privacidad', 'routes/privacidad.tsx'),
  // Panel interno: SPA (no se prerenderiza), noindex.
  route('admin/login', 'routes/admin.login.tsx'),
  layout('routes/admin.layout.tsx', [
    route('admin', 'routes/admin._index.tsx'),
    route('admin/cuenta', 'routes/admin.cuenta.tsx'),
    route('admin/crm', 'routes/admin.crm.tsx'),
    route('admin/crm/embudo', 'routes/admin.crm.embudo.tsx'),
    route('admin/leads', 'routes/admin.leads.tsx'),
    route('admin/leads/:id', 'routes/admin.leads.$id.tsx'),
    route('admin/catalogo', 'routes/admin.catalogo.tsx'),
    route('admin/catalogo/lineas', 'routes/admin.catalogo.lineas.tsx'),
    route('admin/catalogo/productos/nuevo', 'routes/admin.catalogo.productos.nuevo.tsx'),
    route('admin/catalogo/productos/:id', 'routes/admin.catalogo.productos.$id.tsx'),
    route('admin/blog', 'routes/admin.blog.tsx'),
    route('admin/blog/nuevo', 'routes/admin.blog.nuevo.tsx'),
    route('admin/blog/:id', 'routes/admin.blog.$id.tsx'),
    route('admin/distribuidores', 'routes/admin.distribuidores.tsx'),
    route('admin/distribuidores/:id', 'routes/admin.distribuidores.$id.tsx'),
    route('admin/usuarios', 'routes/admin.usuarios.tsx'),
    // Guía de estilo interna.
    route('admin/design', 'routes/admin.design.tsx'),
  ]),
  route('*', 'routes/not-found.tsx'),
] satisfies RouteConfig;
