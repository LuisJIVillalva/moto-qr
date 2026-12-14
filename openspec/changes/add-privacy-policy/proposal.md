# Proposal

## Why

MotoQR guarda en la nube datos de salud, que la Ley 25.326 considera **datos sensibles**, y además requerirá una URL pública de política de privacidad para configurar Google Login en la nueva experiencia web/PWA (`pregenerated-qr-pwa`). Antes de vender stickers o compartir la plataforma con otras personas hace falta una política de privacidad pública y fácil de encontrar que explique en lenguaje simple qué datos se guardan, dónde, para qué y cómo ejercer los derechos.

## What Changes

- **Nueva página `/privacidad`** en la web (`apps/web`), en español y con el estilo oscuro deportivo, sin login y accesible desde cualquier navegador. Cubre en lenguaje simple:
  - Quién es el responsable y cómo contactarlo (datos a completar por el usuario).
  - Qué datos se tratan y dónde:
    - Los datos médicos de emergencia y la foto opcional que el titular decide cargar para mostrar al escanear su QR, en Supabase (AWS São Paulo, Brasil).
    - El correo electrónico de Google usado únicamente para autenticar al titular y permitirle editar su ficha, reemplazar su sticker o borrar sus datos (nunca visible al escanear el QR).
    - La aplicación web / PWA, servida por Vercel.
    - Un hash de la IP para limitar pedidos (no la IP).
  - Finalidad, base legal (consentimiento expreso para datos sensibles) y transferencia internacional.
  - Plazos de conservación y revocación del QR.
  - Derechos de acceso, rectificación y supresión: editar la ficha desde `/mi-ficha`, reemplazar el sticker o usar "Borrar todos mis datos" para eliminar la ficha y la foto y revocar el QR.
  - La AAIP como autoridad de control.
- **Enlace desde la ficha pública y desde la web:** el pie de cada ficha (`/e/[id]`) y la página de ficha no disponible enlazan a `/privacidad` (el flujo de activación web de `pregenerated-qr-pwa` reutiliza esta misma ruta `/privacidad` en su pantalla de consentimiento).
- La página indica que es un **borrador que debe revisar un abogado** hasta que el usuario lo confirme.

### Fuera de alcance

- Revisión legal: la hace un abogado, no el asistente.
- Registro de la base de datos ante la AAIP (trámite del responsable).
- Versión en otros idiomas o tiendas de apps (se retira `apps/mobile` y la app pasa a ser web/PWA).
- Banner de cookies publicitarias o analítica: MotoQR no usa analítica ni cookies de seguimiento (en `/privacidad` y en la lectura pública de `/e/[id]` no se fijan cookies; el inicio de sesión del titular usa únicamente cookies técnicas de sesión).
- Cambios en la base de datos o en Google Login (se implementan en `pregenerated-qr-pwa`).

### Impacto en privacidad

No se agrega ningún dato médico nuevo ni se modifica el backend. La página `/privacidad` no tiene cookies, formularios ni analítica, y no recolecta datos del visitante. La mejora es de transparencia: el titular y quien escanea saben exactamente qué se hace con los datos médicos y el email de autenticación.

## Capabilities

### New Capabilities
- `privacy-policy`: página pública de política de privacidad en `/privacidad` y su enlace desde las fichas públicas y la pantalla de consentimiento web.

### Modified Capabilities
<!-- Ninguna: la ficha (public-emergency-card) y el perfil (emergency-profile) mantienen sus propios requisitos; el contenido y enlace de la política se especifican en privacy-policy. -->

## Impact

- `apps/web`: nueva ruta `/privacidad` (estática, indexable y con caché pública), enlace en el pie de `/e/[id]` y `not-found.tsx`, tests unitarios de contenido y tests E2E de Playwright.
- Despliegue inmediato con el merge a `main` en Vercel (sin builds móviles), desbloqueando la configuración de la pantalla de consentimiento de Google OAuth para `pregenerated-qr-pwa`.
