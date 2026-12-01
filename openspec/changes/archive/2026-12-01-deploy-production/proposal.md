# Proposal

## Why

MotoQR funciona completo en local, pero un QR pegado en un casco solo sirve si el link abre en cualquier celular, en cualquier momento. Hace falta publicarlo en internet. La primera salida tiene que costar **cero**, y no puede degradar lo que ya exige la spec: la ficha pública debe mostrar los datos vitales en menos de 2 segundos.

## What Changes

- **Backend en Supabase Free**, región São Paulo (la más cercana a Argentina): migraciones, la Edge Function `card`, el bucket privado `card-photos`, login anónimo y el secreto `CARD_PROXY_SECRET`.
- **Ficha web en Vercel Hobby**, con `apps/web` desde el monorepo, funciones en São Paulo (`gru1`) junto a la base, despliegue automático de `main` y previews en cada PR.
- **App Android con EAS Build**: un APK de producción firmado, que apunta al backend y a la ficha web en la nube, y se instala directamente (sin Google Play por ahora).
- **Mantener viva la base**: Supabase Free pausa los proyectos sin actividad durante 7 días. Un workflow programado de GitHub Actions consulta la Edge Function todos los días; si falla, GitHub avisa por email, así que también sirve de monitoreo básico.
- **Configuración por entorno** documentada en el README: variables, secretos y cómo desplegar cada parte.

### Fuera de alcance

- Dominio propio: se usa el subdominio gratuito de Vercel.
- Publicar en Google Play (USD 25 por única vez) y cualquier versión iOS.
- CAPTCHA para el login anónimo, planes pagos, CDN propio y monitoreo avanzado.
- Despliegue automático del backend desde CI: la primera vez se despliega a mano con la CLI.

### Impacto en privacidad

Los datos de salud pasan a estar en un servicio en la nube (Supabase, AWS São Paulo). El servidor sigue guardando **solo la proyección pública** y la foto, si es pública; la ficha completa no sale del celular. Las claves de servicio quedan solo en Supabase y en los secretos de GitHub; la app y la web usan únicamente la clave pública (anon), que está protegida por RLS. Antes de abrir el uso al público hay que publicar una política de privacidad (Ley 25.326); queda como seguimiento.

## Capabilities

### New Capabilities
<!-- Ninguna: no cambia el comportamiento especificado (skip_specs). -->

### Modified Capabilities
<!-- Ninguna. Infraestructura y configuración de despliegue; las specs vigentes se cumplen igual en la nube. -->

## Impact

- `apps/web`: `vercel.json` (región y comandos del monorepo) y variables de entorno en Vercel.
- `apps/backend`: config de producción (sin el límite alto de usuarios anónimos de los tests locales), despliegue de migraciones y función.
- `apps/mobile`: `eas.json` (perfil de producción que genera un APK) e `app.json` (`projectId` de EAS).
- `.github/workflows`: nuevo workflow `keep-alive` programado.
- Cuentas necesarias, todas gratuitas: Supabase, Vercel (ya existe) y Expo. Las crea el usuario; no se crean cuentas a su nombre.
