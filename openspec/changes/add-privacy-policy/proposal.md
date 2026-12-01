# Proposal

## Why

MotoQR está en producción y guarda en la nube datos de salud, que la Ley 25.326 considera **datos sensibles**. Antes de compartir la app con otras personas hace falta una política de privacidad pública y fácil de encontrar. Tiene que explicar qué datos se guardan, dónde, para qué y cómo ejercer los derechos. Hoy solo existe el aviso de consentimiento dentro de la app: no hay un texto completo ni nada que pueda leer quien escanea el QR.

## What Changes

- **Nueva página `/privacidad`** en la ficha web (`apps/web`), en español y con el estilo oscuro deportivo, sin login y accesible desde cualquier navegador. Cubre en lenguaje simple:
  - Quién es el responsable y cómo contactarlo (datos a completar por el usuario).
  - Qué datos se tratan y dónde:
    - La ficha completa, cifrada, solo en el celular.
    - La proyección pública y la foto, si es pública, en Supabase (AWS São Paulo, Brasil).
    - La ficha web, servida por Vercel.
    - Un hash de la IP para limitar pedidos (no la IP).
  - Finalidad, base legal (consentimiento expreso para datos sensibles) y transferencia internacional.
  - Plazos de conservación.
  - Derechos de acceso, rectificación y supresión: editar la ficha, regenerar el link y "Borrar todo".
  - La AAIP como autoridad de control.
- **Enlace desde la app**: la pantalla de consentimiento enlaza a la política. Sube la versión del consentimiento, así que quien ya aceptó lo vuelve a ver una vez.
- **Enlace desde la ficha pública**: el pie de cada ficha enlaza a la política.
- La página indica que es un **borrador que debe revisar un abogado** hasta que el usuario lo confirme.

### Fuera de alcance

- Revisión legal: la hace un abogado, no el asistente.
- Registro de la base de datos ante la AAIP (trámite del responsable).
- Versión en otros idiomas, política para iOS o tiendas de apps, y aviso de cookies: la ficha no usa cookies ni analítica.
- Cambios en qué datos se guardan: la política describe lo que ya existe.

### Impacto en privacidad

No se agrega ningún dato médico nuevo ni se cambia dónde se guardan. La página no tiene cookies, formularios ni analítica, y no carga datos del visitante. La mejora es de transparencia: el titular y quien escanea saben qué se hace con los datos.

## Capabilities

### New Capabilities
- `privacy-policy`: página pública de política de privacidad y su enlace desde la app y desde la ficha.

### Modified Capabilities
<!-- Ninguna: el consentimiento (emergency-profile) y la ficha (public-emergency-card) mantienen sus requisitos; el enlace a la política se especifica en privacy-policy. -->

## Impact

- `apps/web`: nueva ruta `/privacidad` (estática), enlace en el pie de `/e/[id]`, tests E2E de Playwright.
- `apps/mobile`: enlace en la pantalla de consentimiento (abre la URL con `EXPO_PUBLIC_CARD_BASE_URL`), `CONSENT_VERSION` sube a 3, textos en `src/i18n/es.ts` y tests.
- Requiere un APK nuevo de EAS para que la app muestre el enlace; la web se despliega sola con el merge a `main`.
