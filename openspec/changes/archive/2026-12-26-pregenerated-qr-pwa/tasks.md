# Tasks

## 1. Dominio compartido (`packages/shared`)

- [x] 1.1 Simplificar los esquemas de `packages/shared` al modelo de minimización pura (ficha pública/editable unificada con `displayName` y `bloodType` obligatorios, resto opcional omitido cuando está vacío, contactos 0..3 y `hasPhoto?: true`) y eliminar módulos exclusivos de mobile (`visibility.ts`, `vital-summary.ts`, `platform.ts`); verificar con `pnpm --filter @moto-qr/shared test:coverage` que pasan todos los tests y la cobertura supera el 80%

## 2. Backend Supabase (estados, administradores, RPCs y Edge Function)

- [x] 2.1 Crear la migración SQL que agrega `status` (`unclaimed | active | revoked`), `batch`, `created_at`, `claimed_at`, `consent_version` y `consent_accepted_at` en `public.public_cards`, hace `owner` nullable mientras `status = 'unclaimed'`, aplica restricciones `CHECK` por estado, índice único parcial `owner where status = 'active'`, crea `private.admin_users`, revoca escrituras directas a `authenticated` y define las RPCs de titular (`claim_card`, `update_my_card`, `replace_card`, `delete_my_card`) y de servicio (`is_admin_email`, `create_qr_batch`, `list_qr_batches`, `get_batch_cards`, `get_public_card`); verificar con tests de integración contra Supabase local (incluyendo rechazo de `card_id` no emitidos, reclamo concurrente, reemplazo atómico, revocación permanente, lote duplicado y aislamiento de `private.admin_users`)
- [x] 2.2 Actualizar la Edge Function `card` (`handler.ts` e `index.ts`) para responder `200 { status: 'unclaimed' }` sin datos del lote/dueño en QRs sin activar, `200 { status: 'active', card, updatedAt }` en QRs activos y `404 card_not_available` indistinguible en QRs inexistentes, inválidos o revocados (y solo servir `/photo` en QRs activos con `hasPhoto: true`); verificar con tests unitarios en `handler.test.ts` y tests de integración

## 3. Autenticación Google y rutas base en `apps/web`

- [x] 3.1 **(vos)** Publicar `add-privacy-policy` en producción (`/privacidad`), crear credenciales OAuth 2.0 en Google Cloud Console con callback de Supabase (`https://<ref>.supabase.co/auth/v1/callback`), habilitar el proveedor Google en Supabase Auth, cargar `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` y `NEXT_PUBLIC_CARD_BASE_URL` en Vercel, y registrar los emails de administradores iniciales en `private.admin_users`
- [x] 3.2 Configurar `@supabase/supabase-js` y `@supabase/ssr` en `apps/web` (incluyendo cliente `server-only` con `SUPABASE_SERVICE_ROLE_KEY` y guard `requireAdmin`), crear `/auth/callback` (validando ruta interna `next` para evitar open redirects) y actualizar `src/proxy.ts` para refrescar cookies de sesión manteniendo `noindex`/`no-store` en `/e/*`, `/mi-ficha/*`, `/admin/*` y `/api/admin/*` sin romper la indexabilidad/caché de `/privacidad` ni los assets de PWA; verificar con tests unitarios de `next` seguro y pruebas de cabeceras con Playwright
- [x] 3.3 Actualizar `apps/web/src/lib/card-api.ts` y `/e/[id]` para distinguir `active` (ficha de emergencia rápida sin login + enlace discreto al pie `"¿Sos el titular? Editar mi ficha"` hacia `/mi-ficha`), `unclaimed` (pantalla de activación con "Continuar con Google", o flujo de reemplazo si el usuario logueado ya tiene otro sticker activo) y `not_available` (404 genérico); verificar con tests E2E de Playwright (incluyendo auditoría de contraste WCAG 2.1 AA con axe)

## 4. Panel `/admin` de generación delegada de lotes (`qr-batches`)

- [x] 4.1 Implementar los route handlers protegidos `GET /api/admin/batches`, `POST /api/admin/batches` (validación de `batch` slug y `1 <= count <= 200`, generación de `card_id`s de 128 bits e inserción atómica en Supabase) y `GET /api/admin/batches/[batch]/cards` (solo `card_id` y `status`, nunca datos médicos ni emails); verificar con tests unitarios/integración los códigos 401, 403 (usuario común o admin revocado), 400/409 (parámetros inválidos o lote duplicado) y 201 (éxito)
- [x] 4.2 Implementar el generador de paquetes de imprenta en navegador (`qrcode` + `jszip`: SVG vectorial, PNG 1024×1024 con corrección nivel H, fondo blanco/módulos negros y quiet zone, y `manifest.csv`) y la UI de `/admin` (pantalla de acceso, vista `403 Sin acceso`, formulario de nuevo lote con descarga automática de `<batch>.zip`, tabla de lotes con contadores y botón para re-descargar `.zip`); verificar con tests unitarios que el `.zip` contiene los archivos válidos y los PNG decodifican a la URL exacta, y con tests E2E de Playwright cubriendo admin autorizado, usuario común rechazado y fallo de servidor sin descarga

## 5. Activación, edición de ficha médica y foto sin EXIF en `apps/web`

- [x] 5.1 Implementar el procesador de foto en navegador (`apps/web/src/lib/photo.ts`) con recorte cuadrado centrado, redimensionado a máximo 512×512 y compresión JPEG <= 300 KB vía `<canvas>` (eliminando metadatos EXIF/GPS); verificar con test unitario/navegador usando una imagen JPEG con EXIF GPS que la salida no contiene marcadores EXIF y respeta el tamaño máximo
- [x] 5.2 Construir el formulario compartido de activación (`/e/[id]` `unclaimed`) y edición (`/mi-ficha`) con React Hook Form + Zod (`@moto-qr/shared`), consentimiento explícito enlazado a `/privacidad` (obligatorio al activar), gestión de contactos (0..3), carga/eliminación de foto en Storage `card-photos` y acción "Borrar todos mis datos" con confirmación + botón "Cerrar sesión"; verificar con tests E2E de Playwright cubriendo activación, validación de errores, edición, borrado total y estado vacío de `/mi-ficha`
- [x] 5.3 Actualizar la página de inicio `/` de `apps/web` explicando cómo activar un MotoQR comprado y con acceso directo a `/mi-ficha` (estilo oscuro deportivo); verificar con Playwright y chequeo de contraste axe

## 6. PWA instalable (`apps/web`)

- [x] 6.1 Agregar `apps/web/src/app/manifest.ts`, metadatos de Apple Web App en `layout.tsx`, íconos PNG 192×192, 512×512 (estándar y maskable) y `apple-touch-icon`, página `/offline` y service worker minimalista `public/sw.js` que solo precachea el shell estático y `/offline` sin cachear nunca `/e/*`, `/mi-ficha`, `/admin`, `/api/*`, `/auth/*` ni respuestas de Supabase; verificar con Playwright que `/manifest.webmanifest` e íconos cargan HTTP 200, el SW se registra y sin red muestra `/offline` sin guardar fichas en Cache Storage

## 7. Retiro de `apps/mobile` y limpieza del monorepo

- [x] 7.1 Eliminar `apps/mobile/`, limpiar referencias en `pnpm-workspace.yaml`, `eslint.config.*`, `package.json`, `.github/workflows/ci.yml` y `README.md`; verificar que `pnpm install`, `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm --filter @moto-qr/web test:e2e` pasan en verde sin rastros de Expo ni Maestro

## 8. Verificación integral en producción

- [x] 8.1 Aplicar la migración SQL en Supabase producción, desplegar la Edge Function `card` y mergear a `main` para publicar `apps/web` en Vercel
- [x] 8.2 Entrar a `/admin` con una cuenta autorizada, generar un lote `prueba-prod` de 1 QR, descargar el `.zip`, escanear el PNG desde un celular real, activar con otra cuenta de Google (confirmando que esa cuenta común recibe `403` en `/admin`), verificar que `/e/<card_id>` carga la ficha en < 2 s sin login, editar la ficha desde `/mi-ficha` y finalmente ejecutar "Borrar todos mis datos" verificando que `/e/<card_id>` queda en "ficha no disponible"
- [ ] 8.3 Probar la instalación de la PWA en la pantalla de inicio de un celular real (separada de 8.2: sin confirmar al archivar)

## Workflow follow-up

- Archivar el cambio con `openspec archive` una vez mergeado y verificado en producción, sincronizando las specs principales.
- Actualizar `openspec/config.yaml` en una tarea de mantenimiento posterior para reflejar que el producto es ahora una PWA con QRs pre-generados y panel `/admin` (sin `apps/mobile`).
