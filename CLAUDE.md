# Bioaqua Frontend

Portal público (catálogo, blog, directorio de distribuidores, formularios) y panel interno `/admin` (CRM, catálogo, blog, usuarios) de **Bioaqua** (Guatemala). Consume la API de `../Bioaqua_Backend` (contrato en su `docs/openapi.yaml`). Fases y decisiones: **`docs/PLAN.md`** (léelo al iniciar sesión y sigue con la siguiente tarea `- [ ]`).

## Stack

React 19, TypeScript estricto, Vite, React Router 7 (modo framework, `ssr: false` + `prerender`), Tailwind 4, shadcn/ui, TanStack Query, React Hook Form + Zod 4, `openapi-fetch`. Pruebas: Vitest + Testing Library (jsdom), Playwright. Lint: ESLint flat + Prettier.

## Estructura de `app/`

- `routes.ts` y `routes/` · `root.tsx` (providers) · `app.css` (Tailwind)
- `api/` cliente `openapi-fetch` (`client.ts`, con el middleware de sesión), `auth.ts` (login/refresh/logout/me con `fetch` directo), `account.ts`, `schema.d.ts` (generado), `errors.ts` (`ApiError`, `Paginated`), `tokenStore.ts`
- `auth/` sesión: `session.ts` (gestor), `crossTab.ts` (Web Locks + BroadcastChannel), `AuthProvider.tsx` (`useAuth`), `RequirePermission.tsx`, `permissions.ts`, `safeNext.ts`
- `components/admin/` armazón del panel (`AdminShell`, `adminNav`, `Forbidden`, `AdminLoading`, `AdminPlaceholder`, `adminMeta`)
- `config/env.ts` entorno validado con Zod · `queryClient.ts`
- `components/ui/` componentes shadcn · `lib/utils.ts` (`cn`)
- Alias `~/` apunta a `app/`.

## Convenciones

- Identificadores en inglés; textos de UI en español.
- Tipos de la API **solo generados** (`npm run api:types`); nunca escribirlos a mano.
- El `accessToken` vive **solo en memoria** (`tokenStore`), nunca en localStorage/sessionStorage (ver "Sesión y panel").
- Las rutas públicas deben coincidir con el sitemap del backend (`/productos/{slug}`, `/blog/{slug}`, `/distribuidores`).
- Errores de la API: `{ error: { code, message, details } }` → `ApiError`.

## Comandos

```bash
npm run dev          # desarrollo
npm run build        # build estático (prerender)
npm run preview      # sirve build/client
npm run typecheck    # react-router typegen && tsc
npm run lint         # ESLint
npm run format       # Prettier
npm test             # Vitest (una pasada); test:watch
npx playwright install chromium   # una sola vez, antes de test:e2e
npm run test:e2e     # Playwright
npm run api:types    # regenera app/api/schema.d.ts desde el backend
```

Variables en `.env` (copiar de `.env.example`): `VITE_API_URL`, `VITE_TURNSTILE_SITE_KEY`, `VITE_SITE_URL` (canonical/Open Graph/JSON-LD; default `http://localhost:5173`). Opcional solo para build: `PRERENDER_API_URL`.

## Rutas públicas (Fase 2)

`/` · `/productos` · `/productos/:slug` · `/blog` · `/blog/:slug` · `/distribuidores` · `/distribuidores/unirse` y `/contacto` (formularios, Fase 3) · `/privacidad` (borrador) · `*` 404. Filtros y página viven en la URL (`~/lib/filters.ts`: `linea`, `necesidad`, `q`, `etiqueta`, `departamento`, `pagina`). Consultas en `app/api/queries/*.ts` (TanStack Query, claves por módulo). SEO con `buildMeta`/JSON-LD de `~/lib/seo.ts` y `<JsonLd>` (escapa `<`).

## Datos y prerender

- `ssr: false`. `react-router.config.ts` → `prerender()` llama a `resolvePrerenderPaths` (`app/lib/prerender.ts`): rutas estáticas + un detalle por slug de `GET /catalog/products` y `/blog/posts` (con `PRERENDER_API_URL`, o `VITE_API_URL` si falta).
- Los detalles (`productos.$slug`, `blog.$slug`) tienen `loader` (solo corre en el build, nunca falla: ante error devuelve `null`) y `clientLoader` (en el navegador evita pedir el `.data`, que no existe en hosting estático, y trae el dato de la API). El componente usa `useQuery` con `initialData` del loader.
- **Sin API en el build** no falla: avisa `[prerender] API no disponible…` y prerenderiza solo el slug de relleno `_` (`/productos/_`, `/blog/_`; React Router exige que toda ruta con `loader` tenga al menos una ruta prerenderizada). Los slugs reales se resuelven en el cliente.
- Límites: los productos/artículos creados después del build no tienen HTML ni SEO propio hasta el siguiente build; el hosting debe reescribir rutas desconocidas a `__spa-fallback.html` (decisión de la Fase 8). Los listados (`/productos`, `/blog`, `/distribuidores`) se prerenderizan solo como armazón y cargan datos en el cliente. La disponibilidad no viene en el producto público: la API solo devuelve los disponibles del mes, por eso se muestra "Disponible este mes".
- El HTML del post (`dangerouslySetInnerHTML`) confía en la sanitización del servidor.

## Diseño (dirección C · Editorial premium)

- Tokens en `app/app.css` (`@theme` de Tailwind 4), mapeados a las variables de shadcn. Guía viva en `/admin/design`.
- Fuentes auto-alojadas (`@fontsource`): Cormorant Garamond (titulares) y Jost (texto). Nada de fuentes por CDN.
- Esquinas rectas (radio 0), nav en mayúsculas con tracking, solo modo claro con bloques oscuros (`dark-surface`).
- Contraste WCAG AA: texto secundario `muted` `#6B6151` (5.31:1 sobre marfil). El champán `#D8C49A` solo sobre fondos oscuros, nunca como texto sobre marfil. Bordes de controles con `input` (≥ 3:1).

## Formularios públicos (Fase 3)

`components/forms/` (`DistributorForm`, `ContactForm`, `Turnstile`, `Honeypot`, `PrivacyConsent`, `useLeadSubmit`), esquemas en `~/lib/schemas/leads.ts` (espejo de `leadsGateway.validator.js`), envío en `~/api/leads.ts`, mensajes de error en `~/lib/leadErrors.ts`. Sin `VITE_TURNSTILE_SITE_KEY`: en desarrollo se envía el token `dev-sin-turnstile`; en producción el formulario se bloquea.

## Seguridad

- La CSP de la Fase 8 debe permitir `https://challenges.cloudflare.com` en `script-src` y `frame-src` (widget Turnstile).
- El honeypot `website` debe viajar siempre vacío; el backend responde 202 sin registrar si trae texto.

## Sesión y panel (Fase 4)

Fuente de verdad: `../Bioaqua_Backend/src/modules/iam/*`, `shared/auth/permissions.js`, `shared/middlewares/csrf.middleware.js`.

**Flujo**
- Login `POST /auth/login` → `accessToken` en memoria (`tokenStore`) + cookie HttpOnly `refresh_token` (Path `/api/v1/auth`). Luego `GET /auth/me` → `user` y `permissions`.
- Al entrar a `/admin` (layout o login) se llama `bootstrap()`: refresh silencioso con la cookie; mientras, estado `checking` y pantalla de carga (sin parpadeo). Las páginas públicas nunca refrescan.
- `client.ts`: ante `401 TOKEN_EXPIRED` → refresh y **un solo** reintento de la petición original (copia hecha antes de enviar, porque el body ya se consumió; el reintento sale por `fetch` directo, sin middleware → sin bucles). Si otra petición ya refrescó, reintenta con el token actual sin otro refresh.
- Refresh rechazado (401/403) o `401 SESSION_REVOKED`/`UNAUTHORIZED` con token → `expire()`: limpia token y caché de TanStack Query, avisa `logout` a las demás pestañas y la guarda redirige a `/admin/login?next=<ruta>`. Un fallo transitorio (red/5xx) NO cierra la sesión.
- Logout: primero lo local (token, caché, aviso a pestañas) y luego `POST /auth/logout` dentro del lock. `POST /auth/password` 204 → `passwordChanged()` (el backend ya revocó todo y limpió la cookie; no se llama a logout) y el login lo explica.
- Refresh y logout llevan `credentials: 'include'` y `X-Requested-With: XMLHttpRequest` (CSRF del backend: cabecera + Origin en `CORS_ORIGINS`). `/auth/me` va sin cookies.

**Single-flight y coordinación entre pestañas**
- El backend rota el refresh token en cada uso y, si recibe uno ya rotado, lo trata como robo y revoca **toda la familia** (incluido el token recién emitido): dos refresh simultáneos con la misma cookie cierran la sesión (comprobado con curl: uno 200, el otro `SESSION_REVOKED`, y la cookie "ganadora" también queda revocada).
- En la pestaña: una sola promesa de refresh compartida. Entre pestañas: Web Lock exclusivo `bioaqua-auth-refresh` alrededor de refresh, login y logout. La pestaña que espera el lock refresca después, con la cookie que la otra ya rotó (el navegador aplica `Set-Cookie` antes de resolver el `fetch`, y el lock se libera después).
- **Decisión: el access token NO se difunde por BroadcastChannel.** El canal `bioaqua-auth` solo lleva `{type:'logout'}` y `{type:'login', userId}`. Motivos: (1) el token no sale nunca de la memoria de la pestaña que lo pidió (cualquier script del mismo origen, incluidas las páginas públicas y lo que carguen, podría escuchar el canal de forma pasiva; pedir un refresh, en cambio, deja rastro y rota la cookie); (2) menos estados raros (tokens viejos o fuera de orden); (3) el coste es un refresh por pestaña cada 15 min. Con `login` de otra pestaña, una pestaña anónima recupera la sesión con su propio refresh (por turnos); si el `userId` es otro, vacía caché y recarga el perfil. Tras cada refresh se compara el `sub` del JWT con el usuario actual (defensa ante cambios de usuario).
- Un resultado de refresh que llega después de terminar la sesión se descarta (contador de generación); sin sesión no se refresca.
- **Sin Web Locks** (Safari < 15.4 y similares): solo hay single-flight y mutex dentro de la pestaña; dos pestañas podrían chocar y cerrar la sesión (riesgo aceptado, el test "control" lo documenta).

**Reglas**
- Nada de tokens en localStorage/sessionStorage/cookies legibles (hay tests). El `sessionStorage` solo tiene la posición de scroll de React Router.
- `next` del login: solo rutas internas `/admin…` (`safeNext`: rechaza `//`, esquemas, `\`, caracteres de control, `..` que escapen, `/admin/login`).
- Permisos: unión literal en `auth/permissions.ts`; `permissions.test.ts` importa el `permissions.js` real del backend (con Node, fuera de Vite) y falla si divergen (se omite si el repo del backend no está al lado). Los desconocidos de `/auth/me` se ignoran.
- El menú y `RequirePermission` son solo interfaz: la API autoriza cada petición. Las secciones de fases futuras son placeholders protegidos por su permiso; página 403 en español.
- Todo `/admin` es SPA (no se prerenderiza) y lleva `noindex, nofollow` (`adminMeta` en cada ruta + `<NoIndex />` en el layout; test que lo exige). Recomendado `X-Robots-Tag: noindex` para `/admin` en el hosting (Fase 8).
- Login: mensaje genérico (`Correo o contraseña incorrectos.`): el backend responde igual a correo inexistente, contraseña mala y cuenta suspendida. 429 → "espera N minutos" si el navegador puede leer `Retry-After`/`RateLimit` (hoy CORS no los expone → "unos minutos").
- Contraseña nueva: mismas reglas que `passwordPolicy` del backend (≥ 12 caracteres, ≤ 72 bytes UTF-8, distinta de la actual) + confirmación solo en el cliente.
- Usuarios de demostración (solo desarrollo): `npm run db:seed:demo` en el backend crea `demo.admin@`, `demo.mercadeo@` y `demo.ventas@bioaqua.test`; la contraseña está en la constante `DEMO_PASSWORD` de `src/database/seeds/demo.seed.js`.

Rutas del panel: `/admin/login` · `/admin` (inicio) · `/admin/cuenta` · `/admin/crm` (+ `/embudo`), `/admin/leads` (+ `/:id`) (`crm:access`) · `/admin/catalogo` (+ `/lineas`, `/productos/nuevo`, `/productos/:id`; `catalog:manage`) · `/admin/blog` (+ `/nuevo`, `/:id`; `blog:manage`) · `/admin/distribuidores` (+ `/:id`; `distributors:manage`) · `/admin/usuarios` (`users:manage`, Fase 7) · `/admin/design`.

## Panel de Mercadeo (Fase 5)

Fuente de verdad: validators/services de `catalog`, `media`, `blog`, `distributors` del backend. Páginas en `components/admin/{catalog,blog,distributors}/` (los `routes/admin.*.tsx` solo envuelven con `RequirePermission`).
- **Datos**: `api/queries/admin/*.ts` (fetchers, `queryOptions`, claves `['admin', …]` y mutaciones). Tras cada mutación se invalidan las claves admin **y** las públicas (`catalogKeys`, `blogKeys`, `distributorKeys`). Filtros y página en la URL (`lib/adminFilters.ts`: `q`, `linea`, `disponible`, `estado`, `departamento`, `visible`, `pagina`).
- **Formularios**: RHF + Zod en `lib/schemas/{catalog,blog,distributors}.ts` (espejo de los validators: mismos límites y mensajes; el backend además quita HTML). Errores 400 `details` → campos con `lib/apiErrors.ts` (`describeFormError`, admite rutas anidadas `images.0.key` y mensajes por código). El slug del producto lo genera el backend y no cambia; el del artículo se edita solo en BORRADOR (409 `BLOG_SLUG_LOCKED`).
- **UX común**: `DataTable` (caption, `scope="col"`, selección, ordenación local de la página con `aria-sort`), `ConfirmDialog` (Radix AlertDialog), avisos `notify` (regiones `role="status"`/`alert`, proveedor en `admin.layout`), `useUnsavedChangesGuard` (`useBlocker` + `beforeunload`; sin `<form>` anidados dentro de los formularios).
- **Imágenes (R2)**: `ImageUploader` valida JPG/PNG/WebP ≤ 5 MB (`api/media.ts`, igual que `media.validator.js`), pide `POST /media/presign` con el cliente `api` y sube con `PUT` **fuera del cliente `api`** (XMLHttpRequest para mostrar progreso): solo la cabecera firmada `Content-Type`, sin `Authorization` ni cookies. El presign devuelve `{ uploadUrl, key, publicUrl }` (sin sobre `data`); se guarda la `key` (`products/…`, `blog/…`). `STORAGE_NOT_CONFIGURED` (503, R2 sin configurar en desarrollo) muestra un aviso y el formulario sigue funcionando sin imagen.
- **Editor del blog**: Tiptap (`components/blog/RichTextEditor.tsx`, extensiones en `editorExtensions.ts`). Solo emite lo que `sanitizeRichText` del backend conserva: h2–h4, p, br, strong/em/u, code/pre, ul/ol/li, blockquote, hr, a (http/https/mailto, `rel="noopener noreferrer"`) y img. Tachado y h1 están desactivados. La imagen se inserta solo con URL pública de R2 (el backend elimina las imágenes de otros hosts). `editorExtensions.test.ts` falla si el editor produce etiquetas fuera de `SANITIZER_ALLOWED_TAGS`; si cambia el sanitizador, actualizar esa lista. El HTML de la vista previa es el del propio editor.
- **Directorio**: publicar exige teléfono o WhatsApp (422 `DISTRIBUTOR_INCOMPLETE`, también al borrar ambos con la ficha visible); la ficha deshabilita «Publicar» y explica el motivo, el listado muestra el error mapeado.

## CRM de Ventas (Fase 6)

Fuente de verdad: `../Bioaqua_Backend/src/modules/crm/` (`funnelStateMachine.js`, validators, service). Páginas en `components/admin/crm/`; consultas en `api/queries/admin/crm.ts` (claves `['admin','crm',…]`; toda mutación invalida `crmKeys.all`).
- **Embudo** (`lib/funnel.ts`, espejo de la máquina de estados): solo siguiente / una atrás / descartar; APROBADO y DESCARTADO son finales. `useStageMover` decide: avance sin faltantes conocidos → POST directo; 422 `MISSING_DATA_GATE` (`details.missing`: campos del lead, `activity`, `assignedTo`, `note`) o retroceso/descarte → `StageMoveDialog` pide lo necesario y guarda en orden (actividad, datos, asignación, etapa). Sin drag & drop obligatorio: cada tarjeta tiene «Mover a…».
- **RBAC**: controles de ADMIN (filtro de vendedor, asignación, borrado, `GET /users`) solo con `crm:reassign`/`crm:delete`; VENTAS solo ve su cartera (la aplica el backend).
- **CSV**: `exportLeadsCsv` usa el cliente `api` con `parseAs: 'blob'` (nunca enlace directo) y `saveBlob`. CORS del backend no expone `X-Export-Truncated`: el recorte también se deduce por tamaño (≥ 5000 filas).
- Filtros en la URL: `q`, `tipo`, `etapa`, `vendedor`, `atendido`, `desde`, `hasta`, `pagina` (`lib/adminFilters.ts`).

## Usuarios (Fase 7)

Fuente de verdad: `../Bioaqua_Backend/src/modules/iam/` (`iam.validator.js`, `iam.service.js`). Solo `/admin/usuarios` (`users:manage`), todo con diálogos: `components/admin/users/` (`UsersPage`, `UserDialogs`); consultas en `api/queries/admin/users.ts` (`userKeys.all = ['admin','users']`, que incluye `userKeys.sellers()`, el selector de vendedores del CRM: toda mutación invalida ambos); esquemas en `lib/schemas/users.ts`; errores en `lib/userErrors.ts`.
- Filtros en la URL: `rol`, `estado` (`activo|suspendido`), `pagina`. La API no tiene búsqueda por texto.
- El ADMIN actual no puede cambiar su rol, suspenderse ni restablecer su contraseña desde ahí (la fila los deshabilita y enlaza a `/admin/cuenta`); la API lo rechaza igual con `SELF_ACTION_NOT_ALLOWED`. `LAST_ACTIVE_ADMIN` y correo repetido (`DUPLICATE_RESOURCE`, 409) tienen mensaje propio.

## Reglas de trabajo

- Sin commits salvo que el usuario lo pida; sin línea de coautor.
- Marcar `[x]` en `docs/PLAN.md` al terminar cada tarea y anotar lo decidido o pendiente.
