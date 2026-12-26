# Design

## Context

Ver `proposal.md` para la motivación y alcance. Estado actual del sistema:
- **Backend (`apps/backend`, Supabase):** tabla `public.public_cards(card_id, owner, payload, updated_at, revoked_at)` con `owner` obligatorio (sesión anónima de Supabase Auth) y un índice único `public_cards_one_active_per_owner`. Esquema privado `private` (hoy con `private.rate_limits`). Bucket privado `card-photos` con ruta `<auth.uid()>/photo.jpg`. Edge Function `card` (`GET /card/<id>` y `GET /card/<id>/photo`) con rate limiting por hash de IP.
- **Web (`apps/web`, Next.js 16 en Vercel):** hoy solo sirve `/e/[id]` y `/e/[id]/foto` (solo lectura). `src/proxy.ts` fija `noindex, nofollow, noarchive`, `no-store` y `no-referrer` en `/e/:path*`.
- **Shared (`packages/shared`):** esquemas Zod (`emergencyProfileSchema`, `publicProjectionSchema`, `visibility.ts`), generador de `card_id` (22 caracteres base62 = 128 bits), `vital-summary.ts` y `palette.ts`.
- **Mobile (`apps/mobile`, Expo/Android):** se retira por completo en este cambio.

## Goals / Non-Goals

**Goals:**
- Garantizar en la base de datos que solo puedan activarse QRs previamente emitidos en un lote (`unclaimed`), sin race conditions.
- Permitir delegar la generación de lotes desde el navegador (`/admin`) a operadores habilitados sin compartir `SUPABASE_SERVICE_ROLE_KEY`, sin acceso a datos médicos y sin redeployar Vercel para dar de alta o quitar operadores.
- Mantener la lectura de emergencia en `/e/[id]` igual de rápida (< 2 s, sin login, sin consultas extra) que hoy.
- Permitir que el titular se autentique con Google, active su sticker, edite datos/foto, reemplace un sticker perdido o borre todo desde cualquier navegador.
- Mantener la PWA instalable sin cachear nunca datos médicos en Cache Storage ni en almacenamiento persistente sin protección.

**Non-Goals:**
- Soporte de edición offline con cola de sincronización en la PWA.
- UI web para administrar usuarios administradores (se hace desde el panel de Supabase en `private.admin_users`).
- Revocación o baja masiva de lotes desde `/admin`.
- Múltiples stickers activos simultáneos por cuenta.
- Pagos en línea o integración con plataformas de e-commerce.

## Decisions

### 1. Evolución de `public_cards` con estados explícitos y mutaciones vía RPC `security definer`

Extendemos `public.public_cards` con:
- `status text not null default 'unclaimed' check (status in ('unclaimed', 'active', 'revoked'))`
- `batch text` (nombre del lote, slug único por lote creado)
- `created_at timestamptz not null default now()`
- `claimed_at timestamptz`
- `consent_version integer`
- `consent_accepted_at timestamptz`
- `owner uuid references auth.users(id) on delete cascade` (ahora **nullable** mientras `status = 'unclaimed'`)

Invariantes por `CHECK`:
- `unclaimed`: `owner is null and payload is null and claimed_at is null and revoked_at is null and consent_version is null`
- `active`: `owner is not null and payload is not null and claimed_at is not null and revoked_at is null and consent_version is not null`
- `revoked`: `payload is null and revoked_at is not null`

Índice único parcial: `public_cards_one_active_per_owner` sobre `(owner) where status = 'active'`.
Índice sobre `(batch)` para listar lotes y recuperar los códigos de un lote rápidamente.

**Seguridad RLS y RPCs del titular:**
- Se revoca `INSERT`, `UPDATE` y `DELETE` directo sobre `public.public_cards` para el rol `authenticated` (solo mantiene `SELECT` de sus propias filas `owner = auth.uid()`). Ningún usuario común puede inventar un `card_id` ni saltar transiciones de estado.
- Toda mutación del titular pasa por funciones `security definer` con `set search_path = ''` que verifican `auth.uid() is not null` y bloquean la fila con `FOR UPDATE`:
  - `claim_card(p_card_id text, p_payload jsonb, p_consent_version integer)`: verifica que la fila esté `unclaimed` y que el usuario no tenga ya una fila `active`; pasa la fila a `active` con `owner = auth.uid()`, `payload`, `claimed_at = now()`, `consent_version`, `consent_accepted_at = now()`.
  - `update_my_card(p_payload jsonb)`: actualiza `payload` y `updated_at` de la fila `active` del `auth.uid()`.
  - `replace_card(p_new_card_id text)`: en una única transacción, bloquea la fila `active` actual del usuario y la fila `unclaimed` destino; revoca la vieja (`status = 'revoked'`, `revoked_at = now()`, `payload = null`) y activa la nueva copiando `payload`, `consent_version` y `consent_accepted_at` (la foto en `<uid>/photo.jpg` sigue asociada al mismo `owner` sin mover archivos).
  - `delete_my_card()`: revoca la fila `active` del usuario (`status = 'revoked'`, `revoked_at = now()`, `payload = null`) y desvincula (`owner = null`) todas sus filas. La llama `DELETE /api/mi-ficha`, que antes borra `<uid>/photo.jpg` y después elimina la cuenta de Supabase Auth; si un paso falla, no informa éxito.
- Se elimina `rotate_card`. `publish_card` y `delete_my_cards` quedan solo por compatibilidad con la app Android retirada: permiten editar y borrar fichas ya publicadas desde una sesión anónima, nunca crear QRs.

**Alternativa descartada:** tabla separada `qr_codes` + `profiles`. Solo justificaba la complejidad extra si una cuenta tuviera múltiples stickers activos simultáneos (1 sticker activo por cuenta).

### 2. Autorización de operadores delegados (`private.admin_users`) y RPCs de lotes

Creamos la tabla `private.admin_users`:
- `email text primary key check (email = lower(btrim(email)))`
- `created_at timestamptz not null default now()`
- Vive en el esquema `private` (ya revocado para `public`, `anon` y `authenticated`), por lo que nadie puede leer ni modificar quién es administrador desde el cliente. El dueño del proyecto agrega o borra emails directo desde Supabase Dashboard sin redeployar Vercel.

Funciones exclusivas de `service_role` (`security definer`, `set search_path = ''`):
- `public.is_admin_email(p_email text) returns boolean`: verifica si `lower(btrim(p_email))` existe en `private.admin_users`.
- `public.create_qr_batch(p_batch text, p_card_ids text[]) returns integer`: valida que no exista ya ese `batch` (evita pisar o mezclar lotes), inserta todas las filas en estado `unclaimed` en una sola transacción y devuelve la cantidad insertada.
- `public.list_qr_batches() returns table (batch text, created_at timestamptz, total bigint, unclaimed bigint, active bigint, revoked bigint)`: devuelve únicamente nombres de lotes, fecha y contadores agregados — nunca datos médicos ni `owner`.
- `public.get_batch_cards(p_batch text) returns table (card_id text, status text)`: devuelve los `card_id` y su estado para poder re-descargar el `.zip` de imprenta, sin ningún dato personal ni médico.

**Alternativa descartada:** CLI local con `SUPABASE_SERVICE_ROLE_KEY` o variable de entorno `ADMIN_EMAILS`. El CLI local no permite delegar sin compartir repo ni clave maestra; una variable de entorno en Vercel requiere redeployar para agregar o revocar a un operador.

### 3. API y descarga `.zip` del panel `/admin` en `apps/web`

- `apps/web` cuenta con un helper server-only `requireAdmin()` que obtiene el usuario autenticado vía `supabase.auth.getUser()` (verificando el JWT contra Supabase Auth, no solo leyendo la cookie), comprueba que tenga email confirmado y llama a `is_admin_email` usando un cliente server-only con `SUPABASE_SERVICE_ROLE_KEY`. Si no está logueado responde `401`; si no es admin responde `403`.
- Rutas server-side en `apps/web`:
  - `GET /admin`: página SSR protegida. Sin sesión → pantalla "Acceso operadores" con Google Login (`next=/admin`). Logueado sin permisos → vista `403 Sin acceso`. Admin válido → panel de generación de lotes + listado de lotes existentes.
  - `GET /api/admin/batches`: devuelve `list_qr_batches()`.
  - `POST /api/admin/batches`: recibe `{ batch, count }` (`1 <= count <= 200`, `batch` slug `[a-z0-9_-]{1,64}`), genera `count` identificadores con `generateCardId()` de `@moto-qr/shared`, llama a `create_qr_batch` y devuelve `{ batch, cardIds }`. Si la inserción en DB falla, responde error y el navegador no genera ningún archivo descargable.
  - `GET /api/admin/batches/[batch]/cards`: devuelve `{ batch, cards: [{ cardId, status }] }` para re-descargar el `.zip` de un lote existente.
- **Armado del `<lote>.zip` en el navegador del operador (`qrcode` + `jszip`):**
  - Una vez confirmada la respuesta del servidor con los `cardIds` ya persistidos en Supabase, el navegador genera para cada código `<card_id>.svg` (vectorial) y `<card_id>.png` (`1024×1024`, corrección nivel `H`, margen `4`, `#000000` sobre `#FFFFFF`), más `manifest.csv` (`card_id,batch,url`), los empaqueta en `<batch>.zip` y dispara la descarga.
  - **Por qué en el navegador del operador y no en una Function de Vercel:** evita timeouts y límites de memoria serverless al renderizar cientos de PNGs de 1024×1024, y permite mostrar progreso al operador, manteniendo la garantía de que ningún QR se genera si antes no fue persistido en Supabase.

### 4. Contrato de la Edge Function `card` para `unclaimed` vs `active` vs `revoked`

`get_public_card(p_card_id)` devuelve `(status, payload, updated_at, owner)` cuando `status in ('unclaimed', 'active')`. Si el ID no existe o está `revoked`, devuelve 0 filas.
- `GET /card/<id>`:
  - `unclaimed` → HTTP `200` con `{ status: 'unclaimed' }` (sin `batch`, sin `owner`, sin datos).
  - `active` → HTTP `200` con `{ status: 'active', card: payload, updatedAt }`.
  - Inexistente, formato inválido o `revoked` → HTTP `404` con `{ error: 'card_not_available' }` (indistinguible).
- `GET /card/<id>/photo`: sirve la imagen únicamente cuando `status = 'active'` y `payload.hasPhoto === true`; en cualquier otro caso responde `404 card_not_available`.

**Riesgo de enumeración evaluado:** al responder `200 unclaimed` para un ID de 128 bits de entropía (`62^22 ≈ 2.7 × 10^39`) protegido con rate limit (30 req/min por hash de IP), adivinar un código sin activar es computacionalmente inviable.

### 5. Autenticación Google OAuth y SSR en `apps/web` (`@supabase/ssr`)

- Se instala `@supabase/supabase-js` y `@supabase/ssr` en `apps/web`.
- Flujo de login:
  1. El botón "Continuar con Google" invoca `supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: '${origin}/auth/callback?next=...' } })`.
  2. `GET /auth/callback` intercambia el `code` por sesión en cookies (`exchangeCodeForSession`) y redirige a `next` solo si es una ruta interna válida (empieza con `/`, no con `//`, sin protocolo).
  3. `apps/web/src/proxy.ts` refresca la sesión en cookies y mantiene cabeceras diferenciadas por ruta:
     - `/e/:path*`, `/mi-ficha/:path*`, `/admin/:path*`, `/api/admin/:path*`: `X-Robots-Tag: noindex, nofollow, noarchive`, `Cache-Control: no-store`, `Referrer-Policy: no-referrer`.
     - `/privacidad`: indexable y cacheable (compatible con `add-privacy-policy`).
     - `/manifest.webmanifest`, `/icons/*`, `/sw.js`: servidos sin restricciones de auth.

### 6. Rutas del titular y foto sin EXIF en el navegador

- `/`: página de inicio explicando cómo activar un MotoQR comprado y acceso a `/mi-ficha`.
- `/e/[id]`:
  - `active`: ficha de emergencia pública (< 2 s, sin login) + enlace discreto al pie `"¿Sos el titular? Editar mi ficha"` hacia `/mi-ficha`.
  - `unclaimed`: sin sesión → "Activá tu MotoQR" con Google Login (`next=/e/[id]`); con sesión sin QR activo → consentimiento (enlazado a `/privacidad`) + formulario de ficha y foto; con sesión con QR activo → confirmación para reemplazar el sticker actual o cancelar.
  - `not_available`: `not-found.tsx` genérico.
- `/mi-ficha`: sin sesión → Google Login; con sesión sin QR activo → estado vacío guiando a escanear el sticker del paquete; con sesión con QR activo → resumen de emergencia, link a `/e/[id]`, edición de ficha y foto, "Cerrar sesión" y "Borrar todos mis datos".
- **Foto (`apps/web/src/lib/photo.ts`):** recorte cuadrado centrado, redimensionado a `<= 512×512` y compresión JPEG `<= 300 KB` mediante `<canvas>`, eliminando todos los metadatos EXIF/GPS antes de subir a `card-photos/<uid>/photo.jpg`.

### 7. PWA liviana sin caché de datos médicos

- `apps/web/src/app/manifest.ts` (`/manifest.webmanifest` con tema oscuro deportivo, `display: 'standalone'`, `start_url: '/mi-ficha'`, íconos 192 y 512 estándar y maskable).
- `apps/web/public/sw.js`: precachea únicamente `/offline` y los íconos/shell estático. **Nunca cachea `/e/*`, `/mi-ficha`, `/admin`, `/api/*`, `/auth/*` ni respuestas de Supabase.**

### 8. Simplificación de `@moto-qr/shared` y retiro de `apps/mobile`

- En `packages/shared`: esquema unificado de ficha (`displayName` y `bloodType` obligatorios, resto opcional omitido cuando está vacío, contactos 0..3, `hasPhoto?: true`), eliminando `visibility.ts`, `vital-summary.ts` y `platform.ts`, manteniendo `card-id.ts`, `palette.ts` y cobertura >= 80%.
- Eliminación completa de `apps/mobile/`, limpiando workspace, ESLint, CI y `README.md`.

## Risks / Trade-offs

- **[Google Cloud Console exige `/privacidad` publicada para producción]** → Implementar y desplegar `add-privacy-policy` antes de pasar Google OAuth a modo Production.
- **[Un operador delegado pierde acceso o deja el equipo]** → Borrar su fila en `private.admin_users` en Supabase revoca el acceso a `/admin` y `/api/admin/*` de forma inmediata en el próximo pedido (sin redeployar Vercel).
- **[Clave `SUPABASE_SERVICE_ROLE_KEY` en Next.js]** → Se importa exclusivamente en módulos marcados con `import 'server-only'` y nunca lleva prefijo `NEXT_PUBLIC_`, garantizando que el bundler nunca la incluya en el cliente.
- **[Dos personas intentan activar el mismo QR `unclaimed` al mismo tiempo]** → `claim_card` usa `SELECT ... FOR UPDATE`; solo la primera transacción tiene éxito.
- **[En Supabase plan gratis la pantalla de Google muestra `<ref>.supabase.co`]** → Aceptable al lanzar; se mejora en el futuro con Custom Domain en Supabase sin cambios de código.
- **[Fichas previas de prueba creadas desde `apps/mobile`]** → La migración asigna `status = 'active'` o `'revoked'` según `revoked_at` y `claimed_at = updated_at` para no romper filas existentes.

## Migration Plan

1. **Prerrequisito (`/privacidad`):** implementar y mergear `add-privacy-policy` para contar con `https://<dominio>/privacidad` en producción.
2. **Configuración externa (usuario):** configurar Google OAuth en Google Cloud Console y Supabase Auth, cargar variables en Vercel (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_CARD_BASE_URL`) e insertar los emails de administradores iniciales en `private.admin_users`.
3. **Backend:** aplicar la migración SQL en Supabase y desplegar la Edge Function `card` actualizada.
4. **Web + limpieza:** mergear `pregenerated-qr-pwa` (Vercel despliega la PWA + `/admin` y `apps/mobile` queda retirada).
5. **Prueba integral real:** entrar a `/admin` con una cuenta autorizada, generar un lote de prueba de 1 QR, descargar el `.zip`, escanear el PNG desde un celular real, activar con otra cuenta de Google, verificar `/e/[id]` sin login, editar desde `/mi-ficha`, verificar que la cuenta no-admin recibe `403` en `/admin`, y ejecutar "Borrar todos mis datos" confirmando que el QR queda revocado.
6. **Rollback:** revertir el PR en Vercel vuelve atrás la web; tomar snapshot de la base de datos antes de aplicar la migración SQL en producción.
