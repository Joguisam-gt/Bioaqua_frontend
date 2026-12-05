# Bioaqua Frontend — Plan

## Objetivo

Un solo proyecto React + TypeScript con:

- el **portal público** de Bioaqua (Guatemala): catálogo, blog, directorio de distribuidores, y los formularios "Quiero ser distribuidor" y contacto;
- el **panel interno** bajo `/admin`: CRM de ventas, catálogo, blog, directorio y usuarios.

Consume la API de `~/Desktop/Bioaqua_Backend`. El contrato está en `docs/openapi.yaml` y la guía en `docs/API.md` del backend.

## Decisiones (2026-11-29)

- **Proyecto:** uno solo. El panel vive en `/admin`.
- **Stack:** React 19, TypeScript estricto y Vite, con **React Router 7 en modo framework**.
  - Las páginas públicas se prerenderizan para el SEO del catálogo y el blog.
  - `/admin` funciona como SPA.
  - La salida es estática y sirve en cualquier hosting.
- **UI:** Tailwind 4 y shadcn/ui.
- **Datos y formularios:**
  - TanStack Query para los datos del servidor.
  - React Hook Form y Zod para los formularios.
- **Cliente de la API:** tipos generados desde `openapi.yaml` con `openapi-typescript`, más `openapi-fetch`. No se escriben tipos de la API a mano.
- **Pruebas:** Vitest y Testing Library para componentes y lógica; Playwright para los flujos de punta a punta.
- **Hosting:** sin decidir (puede ser Cloudflare Pages u otro). Se decide en la Fase 8.
- **Identidad visual:** no hay marca previa. La propone Claude y el usuario la aprueba en la Fase 1, antes de construir pantallas.
- **Restricciones que vienen del backend:**
  - El `accessToken` se guarda solo en memoria.
  - El refresh usa la cookie HttpOnly (Path `/api/v1/auth`), `credentials: 'include'` y la cabecera `X-Requested-With: XMLHttpRequest`.
  - **Solo un refresh a la vez:** dos pestañas que refrescan juntas cierran la sesión. Hace falta single-flight y coordinación entre pestañas.
  - **Front y API deben ser same-site** (mismo dominio registrable) para que la cookie viaje. Esto condiciona el hosting y los dominios.
  - En los formularios públicos van `turnstileToken`, `acceptsPrivacy: true` y el honeypot `website` vacío. Siempre responden 202.
  - Las rutas públicas deben coincidir con el sitemap del backend: `/productos/{slug}`, `/blog/{slug}` y `/distribuidores`.
- **Sin commits** salvo que el usuario lo pida, y **sin línea de coautor**.

## Fases

### Fase 0 — Fundaciones

- [x] Scaffold con React Router 7 (framework), TS estricto, Tailwind 4 y shadcn/ui.
- [x] ESLint y Prettier; Vitest y Testing Library; Playwright.
- [x] `.env.example` (`VITE_API_URL`, `VITE_TURNSTILE_SITE_KEY`), con el entorno validado por Zod.
- [x] Script para generar los tipos desde `../Bioaqua_Backend/docs/openapi.yaml` y cliente `openapi-fetch`.
- [x] Manejo uniforme de errores (`{ error: { code, message, details } }`) y paginación (`meta`).
- [x] `CLAUDE.md` del proyecto con stack, estructura y comandos.

### Fase 1 — Dirección visual (necesita aprobación)

- [x] Proponer 2 o 3 direcciones visuales (belleza y cuidado personal) en un mockup.
- [x] Con la elegida:
  - [x] tokens (color, tipografía, espaciado, radios) y modo claro;
  - [x] componentes base: botón, input, tarjeta de producto, encabezado y pie;
  - [x] logo provisional.

### Fase 2 — Portal público

- [x] Inicio: líneas destacadas y llamados a distribuidor y contacto.
- [x] Catálogo:
  - [x] filtros por línea y necesidad, búsqueda y paginación;
  - [x] detalle `/productos/{slug}`.
- [x] Blog: listado con etiquetas y detalle `/blog/{slug}`, con los productos relacionados.
- [x] Directorio `/distribuidores`, filtrado por departamento.
- [x] SEO:
  - [x] title y meta por página, Open Graph y JSON-LD (Product, Article);
  - [x] canonical;
  - [x] prerender de las rutas públicas.
- [x] Páginas de privacidad y de error 404.

### Fase 3 — Formularios públicos

- [x] "Quiero ser distribuidor" y contacto con Turnstile, honeypot y consentimiento.
- [x] Mismos esquemas Zod que el backend, mensajes en español y confirmación tras el 202.

### Fase 4 — Sesión y armazón del panel

- [x] Login y logout.
- [x] Refresh single-flight con coordinación entre pestañas (BroadcastChannel o Web Locks).
- [x] `GET /auth/me`: guardas de ruta y menú según permisos (ADMIN, MERCADEO, VENTAS).
- [x] Layout de `/admin` y cambio de la propia contraseña.

### Fase 5 — Panel de Mercadeo

- [x] Catálogo:
  - [x] CRUD de líneas y productos;
  - [x] disponibilidad mensual, individual y masiva;
  - [x] subida de imágenes a R2 con URL prefirmada.
- [x] Blog: editor, estados BORRADOR y PUBLICADO, etiquetas y productos ligados.
- [x] Directorio: editar fichas y su visibilidad.

### Fase 6 — CRM de Ventas

- [x] Dashboard.
- [x] Kanban del embudo:
  - [x] compuertas por etapa y retroceso con nota;
  - [x] DESCARTADO con motivo.
- [x] Listado de leads con filtros y la ficha de cada lead (bitácora, atendido, asignación para ADMIN).
- [x] Exportación CSV.

### Fase 7 — Usuarios (ADMIN)

- [x] Listado y alta de usuarios; cambio de rol, de estado y de contraseña.

### Fase 8 — Calidad y despliegue

- [ ] Revisar accesibilidad (WCAG 2.2 AA) y rendimiento (Core Web Vitals).
- [ ] E2E de los flujos clave: formulario público, login y refresh, y mover un lead.
- [ ] Decidir el hosting y los dominios (same-site con la API).
- [ ] Cabeceras de seguridad y CSP (incluido Turnstile).
- [ ] Coordinar con el backend: `CORS_ORIGINS`, hostname y action de Turnstile, y las rutas del sitemap.

## Bitácora

- 2026-11-29: Plan creado. Decididos el stack (React + TS con React Router 7), un solo proyecto y la propuesta visual a cargo de Claude. Siguiente: Fase 0.
- 2026-11-29: Fase 0 terminada (Sonnet medio; verificada por Opus: typecheck, lint, 14 tests y build OK).
  - Versiones: React 19.3, React Router **7.18.7** (fijado: `latest` ya es 8 y `@react-router/dev@7` no lo admite), Vite 8, Tailwind 4.3, ESLint **9** (jsx-a11y aún no admite 10), Zod 4.6, TanStack Query 5.
  - Sin generador: archivos escritos a mano; `components.json` y `button` de shadcn manuales.
  - `react-router.config.ts`: `ssr: false`, prerender de `/`; `/admin` y 404 por SPA fallback. Rutas dinámicas comentadas para Fase 2.
  - `app/api`: `schema.d.ts` generado (`npm run api:types`), cliente `openapi-fetch` con `credentials: 'include'` y Bearer desde token en memoria; punto de refresh comentado (Fase 4). `ApiError`, `unwrap`, `unwrapPaginated`.
  - Pendiente: `npx playwright install chromium` y primer `npm run test:e2e`; aviso de npm `allow-scripts` (esbuild, fsevents) sin aprobar; subir a RR8/ESLint 10 cuando convenga.
  - Siguiente: Fase 1 — Dirección visual (necesita aprobación).
- 2026-11-29: Fase 1 terminada. Elegida la **dirección C · Editorial premium** (mockup en `docs/design/direcciones-visuales.html`). Implementación Sonnet medio; verificación Opus (typecheck, lint, 31 tests, build; revisión visual escritorio y móvil, menú móvil OK, sin errores de consola).
  - Tokens en `app/app.css`; `muted` oscurecido a `#6B6151` (5.31:1) por contraste; champán solo sobre oscuro. Fuentes con `@fontsource` (sin CDN).
  - Componentes: Button (primary, secondary, accent, accent-outline, ghost, link; `loading`), Input, Label, Textarea, FormField (función hijo con props aria), ProductCard, SiteHeader (menú móvil), SiteFooter, PublicLayout, Logo provisional. Guía en `/admin/design`.
  - Inicio con datos de muestra (`// TODO Fase 2`). Enlaces a `/productos`, `/blog`, `/distribuidores`, `/privacidad` caen en 404 hasta la Fase 2.
  - `.claude/launch.json` añadido (servidor de desarrollo en 5173).
  - Siguiente: Fase 2 — Portal público (con datos reales de la API).
- 2026-11-29: Fase 2 terminada (Sonnet medio; verificación Opus: typecheck, lint, 75 tests, build con API real → prerender de 10 productos y 4 posts; revisión en navegador de inicio, catálogo, blog y directorio con datos del seed de demo).
  - Backend: seed `npm run db:seed:demo` (solo desarrollo; 4 líneas, 12 productos, 5 posts, 8 distribuidores).
  - Prerender: estáticas + detalles (`loader` en build, `clientLoader` en cliente). Sin API en el build se prerenderiza un slug de relleno `_` (requisito de RR 7.18). Lo creado tras el build no tiene HTML propio hasta el siguiente build; el hosting debe reescribir rutas desconocidas a `__spa-fallback.html` (Fase 8).
  - Listados e inicio cargan datos en cliente (armazón prerenderizado). Filtros en la URL: `linea`, `necesidad`, `q`, `etiqueta`, `departamento`, `pagina`.
  - `/distribuidores/unirse` y `/contacto` son placeholders hasta la Fase 3. `/privacidad` es borrador pendiente de revisión legal.
  - A revisar: el producto público no trae `isAvailable` (la API solo lista disponibles) → se muestra "Disponible este mes"; sin imágenes reales todavía (placeholder).
  - Siguiente: Fase 3 — Formularios públicos (Turnstile).
- 2026-11-29: Fase 3 terminada (Sonnet medio; verificación Opus: typecheck, lint, 104 tests, build; envío real de `/contacto` contra la API local → 202 y lead `CLIENTE` guardado en la BD de desarrollo).
  - Esquemas Zod en `app/lib/schemas/leads.ts` idénticos al validator del backend (strictObject, mismos límites y mensajes), comprobados contra `schema.d.ts`.
  - Turnstile explícito (`app/components/forms/Turnstile.tsx`), `action` `distributor`/`contact`, reset tras cada intento. Sin site key: en DEV token `dev-sin-turnstile`; en producción el formulario se bloquea.
  - Backend: `TURNSTILE_SECRET` es obligatorio y siempre verifica con Cloudflare; para desarrollo usar el secreto de prueba `1x0000000000000000000000000000000AA` (rechazado en producción). Rate limit: 10 envíos/IP cada 15 min, compartido.
  - Departamento: Select con los 22 departamentos (el backend acepta texto libre).
  - Corrección Opus: nombre accesible explícito en la casilla de privacidad y aviso "se abre en otra pestaña" en su enlace.
  - Pendiente (Fase 8): CSP con `https://challenges.cloudflare.com` en `script-src` y `frame-src`; hostname/action de Turnstile en el backend (I-3).
  - Siguiente: Fase 4 — Sesión y armazón del panel.
- 2026-11-29: Fase 4 terminada (Opus alto; verificación Opus: typecheck, lint, 210 tests, build; accesos por rol con los usuarios de demo vía API: ADMIN todo, MERCADEO sin CRM ni usuarios, VENTAS sin blog ni usuarios). El agente verificó en navegador login, recuperación de sesión en 2.ª pestaña, refresh concurrente serializado sin `REFRESH_TOKEN_REUSED` y logout propagado.
  - Token solo en memoria; refresh single-flight + Web Lock `bioaqua-auth-refresh` (login/refresh/logout dentro del lock). **No se difunde el access token** entre pestañas: BroadcastChannel solo lleva `login`/`logout`; cada pestaña refresca con la cookie ya rotada (justificado en CLAUDE.md).
  - Un único reintento tras `401 TOKEN_EXPIRED`; sesión cerrada ante refresh rechazado o `SESSION_REVOKED`/`UNAUTHORIZED`; fallos de red/5xx no cierran sesión. `safeNext` solo acepta `/admin…`.
  - Test que compara los permisos con `permissions.js` del backend. `noindex` en todo `/admin`.
  - Backend: usuarios de demo por rol en `db:seed:demo` (`demo.{admin,mercadeo,ventas}@bioaqua.test`; contraseña en la constante del seed, solo desarrollo).
  - Riesgos/pendientes: access tokens válidos hasta 15 min tras logout (el backend solo revoca el refresh); sin Web Locks (Safari < 15.4) pueden chocar dos pestañas; 429 sin `Retry-After` expuesto por CORS (anotado en el backend); `X-Robots-Tag: noindex` para `/admin/*` en el hosting (Fase 8); login no distingue cuenta suspendida (`ACCOUNT_SUSPENDED` sin uso).
  - Siguiente: Fase 5 — Panel de Mercadeo.
- 2026-11-29: Fase 5 terminada (Sonnet medio; verificación Opus: typecheck, lint, 269 tests, build con prerender real; datos de demo coherentes: 10 disponibles, 4 publicados). El agente probó en navegador contra la API, como MERCADEO: crear/editar producto, disponibilidad masiva, post borrador → publicado (y de vuelta), visibilidad de distribuidor con error mapeado.
  - Rutas: `/admin/catalogo` (+ `lineas`, `productos/nuevo`, `productos/:id`), `/admin/blog` (+ `nuevo`, `:id`), `/admin/distribuidores/:id`.
  - Editor Tiptap limitado a las etiquetas que conserva `sanitizeRichText` (test que falla si aparece otra). Aviso de cambios sin guardar (`useBlocker` + `beforeunload`).
  - ImageUploader: JPG/PNG/WebP ≤ 5 MB, presign + `PUT` directo con `XMLHttpRequest` (progreso), solo `Content-Type`, sin cookies ni Authorization.
  - **R2 no configurado en desarrollo** (`503 STORAGE_NOT_CONFIGURED`): la subida real sin probar; pendiente con credenciales R2.
  - Slug de producto solo lectura (lo genera el backend); slug de post editable solo en BORRADOR. Líneas sin borrado (el backend no lo tiene).
  - Datos de prueba que quedaron en la BD de desarrollo: producto "Producto Prueba Fase 5" (`BQ-TEST-901`, no disponible) y post "Artículo de prueba Fase 5" (BORRADOR).
  - Siguiente: Fase 6 — CRM de Ventas.
- 2026-12-05: Fase 6 terminada (Sonnet medio; typecheck, lint, 303 tests y build OK; probado en navegador contra la API real con `demo.admin@` y `demo.ventas@`).
  - Rutas: `/admin/crm` (dashboard con rango `?desde=&hasta=`), `/admin/crm/embudo` (kanban, nuevo ítem «Embudo» en el menú), `/admin/leads` (filtros `q`, `tipo`, `etapa`, `vendedor`, `atendido`, `desde`, `hasta`, `pagina`) y `/admin/leads/:id` (ficha 360). Código en `components/admin/crm/`, consultas en `api/queries/admin/crm.ts`, reglas del embudo en `lib/funnel.ts` (espejo de `funnelStateMachine.js`), esquemas en `lib/schemas/crm.ts`.
  - Kanban: «Mover a…» en cada tarjeta (accesible por teclado) y arrastrar y soltar como atajo; solo ofrece siguiente, una atrás y descartar; APROBADO y DESCARTADO sin movimientos. Un avance sin faltantes conocidos se envía directo; si la API responde 422 `MISSING_DATA_GATE` (`details.missing`) o ya sabemos que faltan datos, un diálogo pide justo eso (campos del lead, actividad de contacto, vendedor, nota de la propuesta), lo guarda en orden (actividad, datos, asignación) y reintenta el cambio. Retroceso exige nota; descarte exige motivo (y nota con «Otro»). Los mismos botones viven en la ficha 360.
  - RBAC en la UI: `assignedTo`/filtro de vendedor, asignación, borrado y la lista de usuarios (`GET /users`, solo ADMIN) solo existen con `crm:reassign`/`crm:delete`; VENTAS ve su cartera (lo aplica el backend: lead ajeno = 404). MERCADEO recibe 403 en las rutas CRM.
  - CSV: `api.GET(..., parseAs: 'blob')` (token en memoria, refresca si caduca) + enlace temporal `blob:`; avisa recorte y 429 (10/h). Nombre de archivo de `Content-Disposition` o `prospectos-AAAA-MM-DD.csv`.
  - Pendientes y riesgos (backend, no modificado): (1) CORS no expone `X-Export-Truncated`, `Content-Disposition` ni `Retry-After` (`exposedHeaders`): hoy el recorte se deduce por tamaño (≥ 5000 filas) y el nombre es el de respaldo; (2) el kanban solo trae los primeros 20 por columna (enlace «Ver todos en Leads»); (3) el rango del dashboard se interpreta en UTC (un lead creado después de las 18:00 de Guatemala cae en el día siguiente); (4) no hay endpoint de vendedores para VENTAS ni reabrir descartados (decisión del backend); (5) arrastrar y soltar sin prueba automatizada (jsdom); (6) E2E del flujo «mover un lead» sigue en la Fase 8.
  - Datos de prueba que quedaron en la BD de desarrollo: leads «Prueba F6 …» (uno aprobado, que creó su ficha oculta de distribuidor «Tienda F6 C», uno reasignado y uno borrado). La BD de Bioaqua se levantó con `DB_PORT=5434` porque el 5433 lo ocupa `oms-backend-postgres`.
  - Siguiente: Fase 7 — Usuarios (ADMIN).
- 2026-12-05: Fase 7 terminada (Sonnet medio; typecheck, lint, 332 tests y build OK; probado en navegador contra la API real con `demo.admin@`: alta, cambio de rol, suspender/reactivar y restablecer contraseña).
  - Ruta: solo `/admin/usuarios` (`users:manage`); sin ruta de detalle: todo con diálogos accesibles (AlertDialog de Radix, foco atrapado) desde cada fila. Sin cambios en `routes.ts`. Código en `components/admin/users/` (`UsersPage`, `UserDialogs`), consultas en `api/queries/admin/users.ts`, esquemas en `lib/schemas/users.ts` (espejo de `iam.validator.js`; contraseña con `passwordPolicy` de `schemas/auth`, 72 bytes con `TextEncoder`), errores en `lib/userErrors.ts`.
  - Filtros en la URL: `rol=ADMIN|MERCADEO|VENTAS`, `estado=activo|suspendido`, `pagina`. La API de usuarios NO tiene búsqueda por texto (solo `role`, `status`, `page`, `limit`), así que no hay buscador.
  - Claves: `userKeys.all = ['admin','users']`; el selector de vendedores del CRM (`GET /users?status=active`) pasó de `crmKeys.sellers` a `userKeys.sellers()`, así que toda mutación de usuarios lo invalida (test).
  - Cuenta propia (`useAuth().user.id`): «Cambiar rol», «Suspender» y «Restablecer contraseña» deshabilitados con nota y enlace a `/admin/cuenta`; renombrar sí está permitido (el backend lo permite). Errores mapeados: `SELF_ACTION_NOT_ALLOWED`, `LAST_ACTIVE_ADMIN`, `DUPLICATE_RESOURCE` (correo repetido, 409, se marca en el campo), 400 de validación a campos. El backend responde 400 (no 422) en validación.
  - Suspender y restablecer avisan que cierran todas las sesiones del usuario (el backend revoca también al reactivar).
  - Pendientes: cambio de rol aplica al renovar el access token (hasta 15 min); sin ordenación ni búsqueda en servidor; el listado pide 20 por página.
  - Datos de prueba que quedaron en la BD de desarrollo: usuario «Prueba F7 Usuario» (`prueba.f7@bioaqua.test`, rol MERCADEO, activo, contraseña de prueba cambiada).
  - Para probar: `bioaqua-db` (Docker, puerto 5434) y `DATABASE_URL` del `.env` del backend apunta a 5433, por lo que se arrancó con `DATABASE_URL=…@localhost:5434/bioaqua` solo por entorno (backend sin modificar). Contenedor y servidores detenidos al terminar.
  - Siguiente: Fase 8 — Calidad y despliegue.
- 2026-12-05: Contenedor local del frontend (adelanto de Fase 8; no decide el hosting). Opus, sin subagente.
  - `Dockerfile` (node:22-alpine → build; nginx:1.27-alpine sirve `build/client`), `docker/nginx.conf`, `.dockerignore`, `docker-compose.yml` (servicio `web`, contenedor `bioaqua-web`, puerto **4173**, que ya está en `CORS_ORIGINS` del backend).
  - Uso: `docker compose up -d --build` → http://localhost:4173. Las `VITE_*` se fijan al construir (args del compose; por defecto API `http://localhost:3000`): cambiar la API exige reconstruir.
  - Prerender en el build vía `PRERENDER_API_URL=http://host.docker.internal:3000`; con el backend apagado solo se prerenderiza el slug de relleno `_` (los detalles caen al fallback SPA y cargan en cliente).
  - nginx: `try_files $uri $uri/index.html /__spa-fallback.html`; `/admin` sirve el fallback dentro de su `location` (para conservar `X-Robots-Tag: noindex, nofollow`); `/assets/` con caché inmutable de 1 año; HTML `no-cache`.
  - Pendiente: CSP y demás cabeceras de seguridad (tarea de Fase 8); 404 reales (hoy toda ruta desconocida da 200 + página 404 del SPA).
