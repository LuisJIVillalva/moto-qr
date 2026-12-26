# Proposal

## Why

MotoQR hoy funciona como una app móvil Android donde cada usuario genera su propio QR gratis e imprime su sticker. Queremos cambiar al modelo comercial de **vender stickers QR físicos pre-generados** en paquetes cerrados: nuestro equipo (incluyendo operadores delegados) emite lotes de QRs de antemano desde un panel protegido, el comprador escanea el suyo al abrir el paquete para activarlo y cargar sus datos, y desde ese momento el mismo QR muestra la ficha de emergencia a cualquier rescatista. En paralelo, migrar la experiencia del titular a una **PWA en `apps/web`** elimina la fricción de instalar un APK Android, funciona tanto en Android como en iPhone apenas se escanea el sticker y permite retirar `apps/mobile`.

## What Changes

- **BREAKING — Reemplazo del flujo autogenerado por QRs pre-generados (modelo pago):** el backend deja de aceptar `card_id` arbitrarios creados por clientes. Solo se pueden activar códigos emitidos previamente en lotes y entregados en paquetes cerrados (sin PIN/código de activación aparte).
- **Panel `/admin` en `apps/web` para generación delegada de lotes:** panel protegido por Google Login y una lista privada de operadores autorizados (`private.admin_users` en Supabase, gestionada sin redeployar Vercel ni compartir claves maestras). Permite a cualquier operador habilitado:
  - Crear lotes de N códigos en estado `unclaimed` y descargar un archivo `<lote>.zip` listo para imprenta (SVG vectorial y PNG de alta resolución con corrección de errores nivel H + `manifest.csv` con `card_id`, `batch` y URL `/e/<card_id>`).
  - Consultar el listado de lotes con contadores agregados (`unclaimed`, `active`, `revoked`) sin acceso a datos médicos ni emails de compradores.
  - Volver a descargar el `.zip` de un lote existente si se perdió antes de enviarlo a imprenta.
- **BREAKING — Ciclo de vida de los QRs y 1 sticker activo por cuenta:** cada QR transita `unclaimed -> active -> revoked`. Cada cuenta tiene un único sticker activo; si el titular pierde o cambia el casco y compra otro sticker, al escanearlo autenticado puede reemplazar el anterior (el viejo pasa a `revoked` y los datos pasan al nuevo).
- **BREAKING — Identidad del dueño con Google Login (Supabase Auth):** reemplaza la sesión anónima del dispositivo para que el comprador pueda editar su ficha o reemplazar su sticker desde cualquier teléfono sin perder el control del QR físico que pagó.
- **BREAKING — Activación, carga y edición en `apps/web` como PWA instalable:**
  - Al escanear un QR `unclaimed` (`/e/<card_id>`), la web ofrece activarlo con Google Login, aceptar el consentimiento informado (enlazado a `/privacidad`) y cargar la ficha médica + foto opcional (sin EXIF).
  - Al escanear un QR `active`, `/e/<card_id>` sigue mostrando la ficha de emergencia directo, sin login y en < 2 s, con un enlace discreto al pie (`¿Sos el titular? Editar mi ficha`) que lleva a `/mi-ficha`.
  - Desde `/mi-ficha`, el titular autenticado puede editar su ficha y foto, ver el estado de su QR o ejecutar "Borrar todos mis datos" (borra payload + foto y revoca permanentemente el sticker).
  - `apps/web` incorpora manifest web, íconos y service worker básico para instalarse como PWA desde el navegador en Android e iPhone.
- **BREAKING — Simplificación por minimización de datos:** al no existir almacenamiento local permanente en una app nativa, desaparece la pantalla de visibilidad campo por campo. Solo nombre para mostrar y grupo sanguíneo son obligatorios; el resto de los campos y la foto son opcionales y todo lo que el usuario carga es lo que se muestra al escanear el QR.
- **BREAKING — Retiro de `apps/mobile`:** se elimina la app Expo/Android, sus configuraciones de EAS/Maestro y sus referencias en el monorepo y CI.

### Fuera de alcance

- Pasarela de pagos / e-commerce online (la venta y entrega en paquetes cerrados ocurre fuera de la app).
- Interfaz web para administrar la lista de administradores (las altas y bajas en `private.admin_users` las realiza el dueño del proyecto desde Supabase).
- Baja administrativa de lotes o revocación de QRs desde `/admin`.
- Códigos/PIN de activación aparte o raspaditas (los stickers se entregan en paquetes cerrados).
- Múltiples stickers activos simultáneos bajo una misma cuenta (1 sticker activo por cuenta Google).
- Login con email/OTP o Apple Sign-In (se arranca solo con Google Login; el esquema de Supabase Auth permite sumarlos después).
- Edición de ficha completamente offline con cola de sincronización (la PWA ofrece instalación y respuesta resiliente sin conexión, pero guardar cambios en Supabase requiere conexión).
- Publicación de la política de privacidad en `/privacidad` (se mantiene en el cambio `add-privacy-policy`, que es prerrequisito para pasar Google OAuth a producción).

### Impacto en privacidad

- **No se agregan campos médicos nuevos**, pero cambia el modelo de almacenamiento y la identidad:
  - **Email de Google (`auth.users`):** nuevo dato personal del titular para autenticar y permitir recuperar/editar su sticker físico. Nunca se expone en `/e/<card_id>`, en la API pública ni en el panel `/admin`.
  - **Aislamiento del panel `/admin`:** los operadores delegados solo ven nombres de lotes, `card_id`s para exportar archivos de imprenta y contadores agregados; nunca tienen acceso a datos médicos, fotos ni correos de los compradores.
  - **Minimización reforzada (Ley 25.326):** en Supabase se guarda únicamente lo que el titular decide mostrar en emergencias (no se almacenan datos médicos "privados" u ocultos en la nube).
  - **Consentimiento informado:** se registra la aceptación explícita (versión y fecha) antes de guardar datos médicos al activar el QR, con enlace a `/privacidad`.
  - **Foto del titular:** se sigue recortando y eliminando metadatos EXIF (incluido GPS) en el navegador antes de subir al bucket privado `card-photos`, servida únicamente por la Edge Function sin exponer `owner` ni ruta de Storage.
  - **Revocación y no enumeración:** `card_id` mantiene 128 bits de entropía (22 caracteres base62) con rate limiting por hash de IP. Los códigos `revoked` e inexistentes siguen devolviendo exactamente la misma respuesta genérica `"Ficha no disponible"`. Al borrar todos los datos, payload y foto se eliminan inmediatamente y el QR queda `revoked` sin poder reactivarse.

## Capabilities

### New Capabilities
- `qr-batches`: Generación delegada de lotes de QRs pre-emitidos en estado `unclaimed` desde un panel `/admin` protegido por Google Login + lista de operadores autorizados, con descarga de `.zip` listo para imprenta (SVG, PNG de alta resolución y CSV) y resumen de contadores por lote.
- `pwa-app`: Aplicación web instalable (PWA) en `apps/web` con autenticación del titular por Google Login, gestión de sesión en navegador y retiro de la app móvil nativa.

### Modified Capabilities
- `emergency-profile`: Pasa de app móvil local con visibilidad campo por campo a formulario web autenticado con Google Login y minimización pura (solo se guarda lo que el titular elige mostrar; el borrado total revoca el sticker).
- `emergency-qr`: Reemplaza la generación libre y exportación de sticker desde la app por el ciclo de vida de stickers físicos pre-generados (`unclaimed -> active -> revoked`), con un único sticker activo por cuenta y flujo de reemplazo.
- `public-emergency-card`: Agrega el manejo del estado `unclaimed` en `/e/[id]` para iniciar la activación del comprador y un enlace discreto al pie de la ficha activa para que el titular acceda a editarla.
- `visual-identity`: Aplica el tema oscuro deportivo y contraste WCAG 2.1 AA a toda la PWA web (retirando referencias a la app móvil nativa) y mantiene alto contraste negro sobre blanco en los QRs generados para imprenta.

## Impact

- `apps/backend`: nueva migración SQL sobre `public_cards` (columna `status`, `batch`, `created_at`, `claimed_at`, `consent_version`, `consent_accepted_at`, `owner` nullable mientras está `unclaimed`), tabla `private.admin_users`, RPCs de titular (`claim_card`, `update_my_card`, `replace_card`, `delete_my_card`), RPCs de servicio/admin (`is_admin_email`, `create_qr_batch`, `list_qr_batches`, `get_batch_cards`, `get_public_card`), actualización de Edge Function `card` y tests de integración.
- `packages/shared`: simplificación de esquemas/exports (ficha pública unificada sin toggles de visibilidad ni resumen vital para sticker casero; limpieza de `platform.ts`) manteniendo >= 80% de cobertura.
- `apps/web`: autenticación Google OAuth con `@supabase/ssr` + `@supabase/supabase-js`, rutas `/auth/callback`, `/mi-ficha`, `/admin` y `/api/admin/batches/*`, generación de `.zip` con `qrcode` + `jszip`, flujo de activación en `/e/[id]`, formulario médico + recortador/strip EXIF de foto en navegador, manifest PWA + íconos + service worker, actualización de `proxy.ts` y tests unitarios + E2E Playwright.
- Eliminación completa de `apps/mobile`, ajustes en `pnpm-workspace.yaml`, `eslint.config.*`, `.github/workflows/ci.yml` y `README.md`.
- Configuración externa requerida por el usuario: credenciales OAuth 2.0 en Google Cloud Console + habilitar Google provider en Supabase Auth + publicar `/privacidad` (`add-privacy-policy`) + cargar `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` y `NEXT_PUBLIC_CARD_BASE_URL` en Vercel + cargar los emails autorizados en `private.admin_users`.
