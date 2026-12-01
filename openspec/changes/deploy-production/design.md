# Design

## Context

Ver `proposal.md`. Hoy todo corre en local:

- **Backend**: Supabase local (`apps/backend`), con una migración por cambio, la Edge Function `card` y el bucket `card-photos`. La config local (`config.jsonc`) sube el límite de usuarios anónimos a 300 por hora para los tests.
- **Web**: Next.js 16 (`apps/web`) con SSR, que lee `CARD_API_URL` y, opcionalmente, `CARD_PROXY_SECRET`.
- **App**: Expo SDK 58 (`apps/mobile`) con development build y las variables `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` y `EXPO_PUBLIC_CARD_BASE_URL`, que se incrustan al compilar.
- **Restricciones**: costo cero; la ficha muestra los datos vitales en < 2 s (spec `public-emergency-card`).

## Goals / Non-Goals

**Goals:**
- Las tres piezas en la nube, en planes gratuitos, cerca de Argentina.
- Desplegar sea repetible y quede documentado.
- Detectar (y evitar) que la base se pause.

**Non-Goals:**
- Alta disponibilidad, réplicas o backups más allá de los que trae el plan gratuito.
- Automatizar el despliegue del backend desde CI (se evalúa después de la primera salida).

## Decisions

### 1. Ficha web en Vercel Hobby, no en Render Free
La ficha es lo que abre un paramédico: no puede tardar. Render Free **duerme** el servicio tras 15 minutos sin visitas, y la primera visita tarda 30–60 s en despertarlo. Eso incumple el requisito de < 2 s justo en el caso típico: una ficha que nadie abrió hasta el accidente. Un "ping" cada 10 minutos lo mitiga, pero consume casi todas las 750 h gratuitas del mes y, si el ping falla, la demora vuelve.

Vercel es la plataforma de Next.js: soporta el monorepo, ejecuta el SSR como funciones que arrancan en milisegundos, no duerme y despliega cada push a `main` (previews en los PR). Las funciones se fijan en **`gru1` (São Paulo)**, la misma región que Supabase, para que la consulta a la base sea corta.

- **Confirmado (2026-12-01)**: el plan Hobby es para uso **personal o no comercial**, y el usuario confirmó que MotoQR es un proyecto personal. Si pasa a tener fines comerciales, se migra a Vercel Pro (USD 20/mes) o a Cloudflare Workers (gratis, también para uso comercial, con OpenNext); el código no cambia.
- Alternativa: Render Free con ping → descartada por el arranque en frío. Cloudflare Workers → buena opción, pero requiere cuenta nueva y adaptar Next.js con OpenNext; queda como plan B.

### 2. Backend en Supabase Free, región São Paulo (`sa-east-1`)
Es la misma tecnología que ya usamos en local: las migraciones, la función y las políticas se despliegan sin cambios con la CLI (`supabase link`, `db push`, `functions deploy`, `secrets set`). El plan gratuito alcanza con holgura: 500 MB de base, 1 GB de Storage, 500 000 invocaciones de funciones y 50 000 usuarios activos por mes (los anónimos cuentan como usuarios).

- La config de auth de producción **no** usa el límite de 300 usuarios anónimos por hora de los tests: queda el valor por defecto de Supabase (30 por hora por IP).
- `CARD_PROXY_SECRET`: 32 bytes aleatorios, guardado en los secretos de la función y en las variables de Vercel; nunca en el repo.

### 3. Mantener viva la base: ping diario desde GitHub Actions
Supabase Free pausa el proyecto tras 7 días sin actividad. Una ficha pausada **no abre**: es inaceptable para una app de emergencia. El workflow `keep-alive.yml` corre todos los días (`cron`) y pide `GET <FUNCTIONS_URL>/card/<id-inexistente>`. Eso ejecuta la función y la consulta de rate limiting en la base, así que cuenta como actividad. Además pide la ficha web (`/e/<id>`) para verificar toda la cadena. Si algo falla, el job falla y GitHub manda un email: es el monitoreo básico.

- GitHub desactiva los workflows programados de repos sin actividad durante 60 días: queda documentado en el README.
- Alternativa: un cron externo (cron-job.org) → otra cuenta más; GitHub ya está.

### 4. APK con EAS Build, sin tienda por ahora
`eas.json` con un perfil `production` que genera un **APK** (`buildType: apk`) con las variables de producción. EAS guarda y administra la clave de firma: hay que conservarla, porque las actualizaciones futuras se firman con la misma. El APK se instala directamente (descarga desde el link de EAS). El plan gratuito de EAS alcanza para varios builds por mes.

- La URL de Supabase y la clave anon son públicas por diseño (RLS protege los datos), así que pueden ir en `eas.json`.
- Alternativa: compilar el APK de release en local con Gradle → hay que guardar la clave de firma a mano y no queda reproducible. Google Play → USD 25; queda para cuando haya usuarios.

### 5. Orden de despliegue
Backend → web (necesita la URL de las funciones) → keep-alive → APK (necesita las URL de Supabase y de la web). Cada paso se verifica antes de pasar al siguiente.

## Risks / Trade-offs

- [Vercel Hobby es para uso no comercial] → confirmado como proyecto personal; migrar a Vercel Pro o a Cloudflare si cambia el uso.
- [Supabase pausa el proyecto si falla el ping] → ping diario con aviso por email; el margen es de 7 días.
- [Abuso del login anónimo (creación masiva de usuarios)] → límite por IP de Supabase; CAPTCHA (Turnstile) como seguimiento si aparece abuso.
- [Perder la clave de firma de Android] → la administra EAS; documentar que no se borre el proyecto de Expo.
- [Datos de salud en la nube] → solo la proyección pública y la foto pública; política de privacidad pública antes de abrir el uso.

## Migration Plan

Primer despliegue, sin datos que migrar.
1. Crear el proyecto de Supabase y aplicar la migración, la función y el secreto.
2. Conectar el repo a Vercel y configurar las variables.
3. Activar `keep-alive`.
4. Generar el APK y probarlo en el celular contra producción.

Rollback: Vercel permite volver a un despliegue anterior con un clic; la app puede reinstalarse desde un build anterior de EAS.

## Open Questions

- ~~Nombre del proyecto en Vercel~~ → resuelto: `https://moto-qr-phi.vercel.app` (`moto-qr.vercel.app` ya era de otra persona). El dominio de producción es público; *Deployment Protection* queda en *Standard* (protege solo los previews).
