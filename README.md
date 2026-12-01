# MotoQR

App móvil para motociclistas: cada usuario carga su ficha médica de emergencia (grupo sanguíneo, alergias, patologías, contactos) y genera un QR para el casco o la moto. Quien lo escanea ve los datos vitales aun sin internet y, con conexión, la ficha completa.

> MotoQR no reemplaza la atención médica profesional.

## Requisitos

- Node.js **>= 22.20** (ver `.nvmrc`; con nvm: `nvm use`)
- pnpm 10, a través de Corepack (viene con Node):

```bash
corepack enable
```

## Estructura

```
apps/
  mobile/          App Expo (React Native) para el motociclista
  web/             Ficha pública que se abre al escanear el QR (Next.js)
  backend/         Supabase: migraciones, Edge Function de lectura pública, tests de integración
packages/
  shared/          Dominio compartido: esquemas, proyección pública, codificación del QR
openspec/          Specs y cambios (desarrollo guiado por especificaciones)
```

## Primeros pasos

```bash
pnpm install
```

`pnpm install` también activa los hooks de git (Husky).

## Comandos

| Comando                                       | Qué hace                                      |
| --------------------------------------------- | --------------------------------------------- |
| `pnpm lint`                                   | ESLint en todo el repo                        |
| `pnpm lint:fix`                               | ESLint corrigiendo lo automático              |
| `pnpm format`                                 | Formatea con Prettier                         |
| `pnpm format:check`                           | Verifica el formato sin modificar             |
| `pnpm typecheck`                              | `tsc` en modo strict en cada paquete          |
| `pnpm test`                                   | Tests de todos los paquetes                   |
| `pnpm --filter @moto-qr/shared test:coverage` | Tests de `shared` con mínimo de 80% cobertura |

CI (`.github/workflows/ci.yml`) corre formato, lint, typecheck, tests, los tests de integración del backend, los E2E de la ficha web y la validación de OpenSpec en cada PR.

## Backend local (Supabase)

El backend corre en local con la CLI de Supabase (instalada como dependencia del proyecto, no hace falta instalarla aparte). Requiere **Docker** funcionando.

1. Levantar el stack (la primera vez descarga las imágenes de Docker y tarda unos minutos):

   ```bash
   pnpm --filter @moto-qr/backend db:start
   ```

   Al arrancar aplica las migraciones de `apps/backend/supabase/migrations/` y sirve las Edge Functions.

2. Ver URLs y claves locales (son de desarrollo, no secretas):

   ```bash
   pnpm --filter @moto-qr/backend db:status
   ```

3. Correr los tests de integración (RLS, lectura pública, rate limiting, publicar/regenerar/borrar):

   ```bash
   pnpm --filter @moto-qr/backend test:integration
   ```

4. Volver a aplicar las migraciones desde cero (borra los datos locales):

   ```bash
   pnpm --filter @moto-qr/backend db:reset
   ```

5. Apagar el stack:

   ```bash
   pnpm --filter @moto-qr/backend db:stop
   ```

Piezas principales:

- `public_cards`: guarda **solo** la proyección pública de cada ficha. Row Level Security: cada usuario (anónimo) ve y escribe solo su fila.
- Funciones para la app: `publish_card(card_id, payload)`, `rotate_card(new_card_id, payload)` y `delete_my_cards()`.
- Lectura pública: `GET <FUNCTIONS_URL>/card/<id>`, sin login, con `noindex` y `no-store`. Un id inexistente, revocado o inválido devuelven la misma respuesta 404. Máximo 30 pedidos por minuto por IP (se guarda el hash de la IP, no la IP).
- Foto pública: `GET <FUNCTIONS_URL>/card/<id>/photo`. Las fotos viven en el bucket **privado** `card-photos` de Supabase Storage (una por usuario, en `<uid>/photo.jpg`, solo JPEG de hasta 300 KB); nadie las lee directamente. La función la entrega solo si la ficha publicó `hasPhoto`, sin exponer su ubicación ni el id del dueño; si no, responde el mismo 404 genérico.
- Si la función recibe el secreto `CARD_PROXY_SECRET`, confía en la IP del visitante que le reenvía la ficha web (`x-moto-client-ip`). Sin ese secreto, todos los pedidos de la web contarían como uno solo. En local se configura en `apps/backend/supabase/functions/.env` (no se versiona); en producción, con `supabase secrets set`.

## Ficha web (`apps/web`)

Página Next.js que se abre al escanear el QR: `/e/<id>`. Se renderiza en el servidor, sin login, y muestra primero grupo sanguíneo, alergias y condiciones críticas, después los botones para llamar a los contactos y al final el resto de los datos públicos. Si el titular publicó su foto, aparece junto al encabezado (servida por `/e/<id>/foto`, sin caché).

Usa el tema **oscuro deportivo** compartido con la app: los colores salen de `packages/shared/src/theme/palette.ts` (un test verifica el contraste WCAG AA de cada combinación) y la tipografía es Barlow Condensed.

1. Copiar las variables de entorno y completar `CARD_API_URL` (con el backend local, la `FUNCTIONS_URL` de `db:status`):

   ```bash
   cp apps/web/.env.example apps/web/.env.local
   ```

2. Levantar en desarrollo en http://localhost:3000:

   ```bash
   pnpm --filter @moto-qr/web dev
   ```

3. Tests E2E (Playwright, emulando un celular). Levantan solos una API falsa y un build de producción; la primera vez hay que instalar Chromium:

   ```bash
   pnpm --filter @moto-qr/web exec playwright install chromium
   ```

   ```bash
   pnpm --filter @moto-qr/web test:e2e
   ```

## App móvil (`apps/mobile`)

App Expo (React Native) del motociclista: consentimiento, ficha médica cifrada en el celular (SQLite + SQLCipher), foto opcional (privada por defecto, sin metadatos), visibilidad por campo, QR de emergencia, publicación, regeneración del link y borrado total. Tema oscuro deportivo con Barlow Condensed; el sticker para imprimir sigue en blanco y negro.

La base cifrada usa SQLCipher, que **no está en Expo Go**: hay que usar un _development build_.

1. Configurar las variables (Supabase y URL base de la ficha web):

   ```bash
   cp apps/mobile/.env.example apps/mobile/.env.local
   ```

   Sin estas variables la app funciona igual, pero no publica la ficha ni arma el link del QR.

2. Con un celular Android conectado por USB (con la depuración USB activada), redirigir los puertos para que el celular llegue al backend, a la ficha web y a Metro de esta máquina. Con esto, en `.env.local` se usa `http://localhost:...`:

   ```bash
   for p in 8081 54321 3000; do adb reverse tcp:$p tcp:$p; done
   ```

3. Compilar e instalar el development build (la primera vez tarda varios minutos):

   ```bash
   pnpm --filter @moto-qr/mobile android
   ```

4. Tests unitarios y de componentes:

   ```bash
   pnpm --filter @moto-qr/mobile test
   ```

5. Flujo E2E con [Maestro](https://maestro.mobile.dev) en el celular (necesita el backend y la ficha web corriendo). El flujo elige la foto **más reciente** de la galería, así que antes hay que subir una imagen de prueba:

   ```bash
   adb push foto-de-prueba.jpg /sdcard/Pictures/ && adb shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Pictures/foto-de-prueba.jpg
   ```

   ```bash
   maestro test apps/mobile/e2e/emergency-flow.yaml
   ```

   Maestro cambia el teclado del celular; para volver al de Samsung: `adb shell ime set com.samsung.android.honeyboard/.service.HoneyBoardService`.

`android/` no se versiona: Expo lo genera desde `app.json`. La app iOS está fuera de alcance por ahora.

## Producción (planes gratuitos)

| Pieza                                              | Servicio                          | Región             |
| -------------------------------------------------- | --------------------------------- | ------------------ |
| Base, login anónimo, Storage, Edge Function `card` | Supabase Free                     | São Paulo          |
| Ficha web (`apps/web`)                             | Vercel Hobby                      | `gru1` (São Paulo) |
| App Android                                        | EAS Build (APK)                   | —                  |
| Ping diario                                        | GitHub Actions (`keep-alive.yml`) | —                  |

Por qué así: ver `openspec/changes/deploy-production/design.md`. La ficha tiene que abrir en < 2 s, y Render Free duerme el servicio (30–60 s para despertar).

> **Uso no comercial.** El plan Hobby de Vercel es para proyectos personales o no comerciales. Si MotoQR pasa a uso comercial, hay que migrar la web a Vercel Pro o a Cloudflare Workers; el código no cambia.

### Backend (Supabase)

Desde `apps/backend`, con la CLI del proyecto:

```bash
./node_modules/.bin/supabase login
./node_modules/.bin/supabase link --project-ref <ref>
./node_modules/.bin/supabase db push
./node_modules/.bin/supabase secrets set CARD_PROXY_SECRET=<secreto>
./node_modules/.bin/supabase functions deploy card --no-verify-jwt
```

- **No usar `supabase config push`**: `config.jsonc` es la config local y de CI (sube a 300 por hora el límite de usuarios anónimos para los tests). En producción, la configuración de auth se hace en el panel de Supabase: activar _Anonymous sign-ins_ y dejar el límite por defecto.
- `CARD_PROXY_SECRET`: 32 bytes aleatorios (`openssl rand -hex 32`). Va en los secretos de la función y en Vercel; nunca en el repo.

### Ficha web (Vercel)

Proyecto de Vercel con raíz `apps/web` (región fijada en `apps/web/vercel.json`), publicado en **https://moto-qr-phi.vercel.app**: es la URL que va en los QR, así que no hay que renombrar el proyecto ni quitarle el dominio. _Deployment Protection_ en _Standard_ (protege solo los previews; el dominio de producción tiene que ser público). Variables de entorno:

- `CARD_API_URL` = `https://<ref>.supabase.co/functions/v1`
- `CARD_PROXY_SECRET` = el mismo secreto que la función

Cada push a `main` se despliega solo; cada PR tiene su preview.

### Ping diario (keep-alive)

Supabase Free pausa el proyecto tras 7 días sin actividad, y una ficha pausada no abre. `.github/workflows/keep-alive.yml` corre `scripts/keep-alive.sh` todos los días y consulta la Edge Function y la ficha web; si algo falla, GitHub avisa por email. Necesita estas variables del repo (_Settings → Secrets and variables → Actions → Variables_):

- `SUPABASE_FUNCTIONS_URL` = `https://<ref>.supabase.co/functions/v1`
- `CARD_BASE_URL` = URL de la ficha web en Vercel

GitHub desactiva los workflows programados si el repo pasa 60 días sin actividad: en ese caso hay que reactivarlo desde la pestaña _Actions_.

Para probarlo a mano:

```bash
FUNCTIONS_URL=https://<ref>.supabase.co/functions/v1 CARD_BASE_URL=https://<web> scripts/keep-alive.sh
```

### App Android (EAS Build)

Desde `apps/mobile`, con una cuenta de Expo:

```bash
pnpm exec eas login
pnpm exec eas init
pnpm exec eas build --platform android --profile production
```

El perfil `production` de `eas.json` genera un APK con las variables `EXPO_PUBLIC_*` de producción. La URL de Supabase y la clave anon son públicas por diseño: RLS protege los datos. EAS guarda la clave de firma de Android: **no borres el proyecto de Expo**, porque las actualizaciones tienen que firmarse con la misma clave.

## Convenciones

- **Commits**: [Conventional Commits](https://www.conventionalcommits.org/es/) (`feat:`, `fix:`, `chore:`, `docs:`, `test:`…). El hook `commit-msg` rechaza mensajes que no cumplen.
- **Pre-commit**: lint-staged corre ESLint y Prettier sobre los archivos modificados.
- **TypeScript strict** en todos los paquetes; nada de `any` implícitos.
- **Privacidad**: `console` está prohibido en el código de la app; nunca se loguean datos médicos.
- **Arquitectura**: lógica de dominio pura en `packages/shared`, UI organizada por features.

## Flujo de trabajo con OpenSpec

Todo cambio de comportamiento empieza como una propuesta en `openspec/changes/`. Con Claude Code se usan las skills incluidas (`/openspec-propose`, `/openspec-apply-change`, `/openspec-archive-change`); desde la terminal:

```bash
npx @fission-ai/openspec list
npx @fission-ai/openspec list --specs
npx @fission-ai/openspec validate --all --strict
```

1. **Proponer**: `proposal.md`, specs delta, `design.md` y `tasks.md`.
2. **Revisar** la propuesta antes de escribir código.
3. **Implementar** las tareas en orden, marcándolas en `tasks.md`.
4. **Archivar** (`npx @fission-ai/openspec archive <cambio>`) para fusionar las specs en `openspec/specs/`.

El contexto del proyecto (stack, buenas prácticas, privacidad) está en `openspec/config.yaml`.
