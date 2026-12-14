# Design

## Context

Ver `proposal.md`. Hoy:
- La web (`apps/web`, Next.js 16 en Vercel `gru1`) tiene `/e/[id]` y `/e/[id]/foto`. El pie de la ficha muestra la fecha y un aviso médico. `src/proxy.ts` agrega `noindex` y `no-store` a `/e/:path*`.
- Con el cambio `pregenerated-qr-pwa`, la app móvil nativa (`apps/mobile`) se retira y toda la experiencia del titular (Google Login, consentimiento al activar un QR y edición en `/mi-ficha`) vivirá en `apps/web`.
- Google Cloud Console exige una URL pública de política de privacidad para habilitar Google OAuth en producción.

## Goals / Non-Goals

**Goals:**
- Una sola fuente del texto de la política en `/privacidad` dentro de `apps/web`, estática, rápida y sin datos del visitante.
- Reflejar con precisión el modelo web/PWA (datos médicos cargados por minimización + email de Google para gestión del titular + hash de IP para rate limiting).

**Non-Goals:**
- Modificar `apps/mobile` (que se retira en `pregenerated-qr-pwa`).
- Versionado histórico de la política: alcanza con la fecha de última actualización.

## Decisions

### 1. Política como página estática en `apps/web`
La política vive en `/privacidad`, prerenderizada en el build de Next.js. Así la pueden leer el titular, quien escanea el QR y Google OAuth, y cualquier corrección se publica automáticamente con un deploy de Vercel.
- Alternativa descartada: alojarla en un servicio externo (Notion/Google Docs). Rompe la identidad visual, agrega terceros y dificulta verificarla con Playwright.

### 2. Contenido en un módulo de datos tipado
Las secciones van en un módulo de `apps/web/src/lib`, y la página las renderiza. Así los tests verifican que estén todas las secciones exigidas por la spec, y los datos del responsable quedan en un solo lugar (`PRIVACY_CONTROLLER`). Si esos datos faltan, o si `PRIVACY_REVIEWED` es `false`, la página muestra un aviso visible de borrador.
- Alternativa descartada: MDX. Agrega una dependencia y configuración de build para una sola página.

### 3. Indexable y cacheable, sin afectar `/e/*`
Las fichas (`/e/*`) mantienen `noindex, nofollow, noarchive` y `Cache-Control: no-store`. `/privacidad` no contiene datos personales y conviene que sea encontrable por buscadores y por la verificación de Google OAuth, por lo que es indexable y lleva `Cache-Control` público con revalidación, sin fijar cookies.

### 4. Enlace desde las fichas y reutilización en el consentimiento web
- El pie de `/e/[id]` y de `not-found.tsx` enlazan directamente a `/privacidad`.
- El flujo de consentimiento al activar un QR en `pregenerated-qr-pwa` enlazará a la misma ruta `/privacidad` (abierta en nueva pestaña o manteniendo el formulario en curso sin aceptar automáticamente).

## Risks / Trade-offs

- [El texto no tiene revisión legal] → aviso visible de borrador hasta que el usuario confirme la revisión (`PRIVACY_REVIEWED`); la revisión queda como tarea del usuario.
- [Los datos del responsable son personales] → solo los carga el usuario, y la política puede usar un email de contacto específico del proyecto en lugar del personal.
- [El cambio se despliega antes que `pregenerated-qr-pwa`] → el texto ya describe el modelo web con Google Login y minimización; mientras se implementa `pregenerated-qr-pwa`, la página sigue marcada como borrador hasta el lanzamiento comercial.

## Migration Plan

1. Mergear `add-privacy-policy`: Vercel publica `/privacidad` y el enlace en el pie de `/e/[id]` y `not-found.tsx`.
2. Usar `https://<dominio>/privacidad` al configurar la pantalla de consentimiento OAuth de Google en `pregenerated-qr-pwa`.
3. Rollback: revertir el merge en Vercel vuelve atrás la web sin afectar datos ni backend.

## Open Questions

- Datos del responsable para la sección de contacto: nombre (o "MotoQR — proyecto personal de …"), email de contacto y ciudad. Los completa el usuario al implementar; mientras tanto, la página se publica como borrador. No cambia la spec ni las tareas.
