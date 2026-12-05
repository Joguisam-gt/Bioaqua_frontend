export const ADMIN_ROBOTS = 'noindex, nofollow';

/** `meta` de cada ruta de /admin: título del panel y noindex (los buscadores no deben indexarlo). */
export function adminMeta(title: string) {
  return [{ title: `${title} — Panel Bioaqua` }, { name: 'robots', content: ADMIN_ROBOTS }];
}

/**
 * Refuerzo del noindex en el propio componente (React 19 lo eleva al <head>), por si una ruta hija
 * olvidara exportar `meta`. Recomendado además `X-Robots-Tag: noindex` para /admin en el hosting.
 */
export function NoIndex() {
  return <meta name="robots" content={ADMIN_ROBOTS} />;
}
