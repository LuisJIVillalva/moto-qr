# MotoQR

Aplicación web progresiva (PWA) para fichas médicas de emergencia con códigos QR físicos pre-generados para motociclistas. El equipo (o un operador delegado desde `/admin`) emite lotes de stickers en paquetes cerrados; el comprador escanea el suyo al abrir el paquete, inicia sesión con Google y carga sus datos vitales. Desde ese momento, el mismo QR muestra la ficha de emergencia a cualquier rescatista sin login ni apps instaladas.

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
  web/             PWA Next.js: ficha pública (/e/[id]), activación, /mi-ficha, /admin y /privacidad
  backend/         Supabase: migraciones, Edge Function de lectura pública, tests de integración
packages/
  shared/          Dominio compartido: esquemas minimizados, validación de lotes, card_id y paleta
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
| `pnpm test`                                   | Tests unitarios de todos los paquetes         |
| `pnpm --filter @moto-qr/shared test:coverage` | Tests de `shared` con mínimo de 80% cobertura |
| `pnpm --filter @moto-qr/web test:e2e`         | Tests E2E de la PWA con Playwright            |

CI (`.github/workflows/ci.yml`) corre formato, lint, typecheck, tests unitarios, integración del backend, E2E de la PWA y la validación de OpenSpec en cada PR.

## Backend local (Supabase)

El backend corre en local con la CLI de Supabase (instalada como dependencia del proyecto). Requiere **Docker** funcionando.

```bash
pnpm --filter @moto-qr/backend db:start
pnpm --filter @moto-qr/backend db:status
pnpm --filter @moto-qr/backend test:integration
pnpm --filter @moto-qr/backend db:reset
pnpm --filter @moto-qr/backend db:stop
```

Piezas principales:

- `public_cards`: almacena QRs en estados `unclaimed -> active -> revoked` (un único sticker activo por cuenta Google). Los usuarios comunes solo leen sus filas y operan mediante RPCs controladas (`claim_card`, `update_my_card`, `replace_card`, `delete_my_card`).
- `private.admin_users`: lista privada de emails autorizados para acceder al panel `/admin` y emitir lotes mediante RPCs exclusivas de `service_role` (`is_admin_email`, `create_qr_batch`, `list_qr_batches`, `get_batch_cards`).
- Lectura pública: `GET <FUNCTIONS_URL>/card/<id>`, sin login, con `noindex` y `no-store`. Devuelve `unclaimed`, `active` o `404 card_not_available` (indistinguible para inexistente, inválido o revocado), con rate limiting por hash de IP (30 req/min).
- Foto pública: `GET <FUNCTIONS_URL>/card/<id>/photo` desde el bucket privado `card-photos` (`<uid>/photo.jpg`, JPEG <= 300 KB, sin metadatos EXIF).

## PWA Web (`apps/web`)

Aplicación Next.js 16 instalable como PWA (`manifest.ts`, íconos en `public/icons/`, `/offline` y `public/sw.js` que nunca cachea datos médicos).

Rutas principales:

- `/`: página de inicio y acceso a `/mi-ficha`.
- `/e/[id]`: ficha de emergencia pública (< 2 s, sin login, alto contraste) si está `active`; flujo de activación con Google Login (o reemplazo de sticker si ya tiene uno activo) si está `unclaimed`; página genérica de no disponible si es inexistente o `revoked`.
- `/mi-ficha`: acceso con Google Login para editar datos/foto o borrar todos los datos (revocando el QR).
- `/admin`: panel delegado de emisión de lotes con descarga de `<lote>.zip` (SVG + PNG 1024×1024 nivel H + `manifest.csv`) y contadores sin datos médicos.
- `/privacidad`: política de privacidad estática e indexable (Ley 25.326).

```bash
cp apps/web/.env.example apps/web/.env.local
pnpm --filter @moto-qr/web dev
```

Tests E2E (Playwright):

```bash
pnpm --filter @moto-qr/web exec playwright install chromium
pnpm --filter @moto-qr/web test:e2e
```

## Producción

| Pieza                                            | Servicio                          | Región             |
| ------------------------------------------------ | --------------------------------- | ------------------ |
| Base, Google Auth, Storage, Edge Function `card` | Supabase                          | São Paulo          |
| PWA Web (`apps/web`)                             | Vercel                            | `gru1` (São Paulo) |
| Ping diario                                      | GitHub Actions (`keep-alive.yml`) | —                  |

### Backend (Supabase)

```bash
./node_modules/.bin/supabase login
./node_modules/.bin/supabase link --project-ref <ref>
./node_modules/.bin/supabase db push
./node_modules/.bin/supabase secrets set CARD_PROXY_SECRET=<secreto>
./node_modules/.bin/supabase functions deploy card --no-verify-jwt
```

En Supabase Dashboard:

1. Habilitar el proveedor **Google** en _Authentication → Providers_ usando las credenciales OAuth 2.0 de Google Cloud Console (callback `https://<ref>.supabase.co/auth/v1/callback`).
2. En _Authentication → URL Configuration_, poner como **Site URL** `https://moto-qr-phi.vercel.app` y agregar en **Redirect URLs** `https://moto-qr-phi.vercel.app/auth/callback**`. Sin esto, el login con Google no vuelve a la web.
3. En _Authentication → Providers_, desactivar **Email** y los ingresos anónimos: solo se entra con Google. Las sesiones que ya tiene la app Android siguen sirviendo para editar o borrar sus fichas.
4. Agregar los emails de operadores autorizados en `private.admin_users`:
   ```sql
   insert into private.admin_users (email) values ('operador@gmail.com');
   ```

### Web / PWA (Vercel)

Variables de entorno en Vercel (proyecto con raíz `apps/web`):

- `CARD_API_URL` = `https://<ref>.supabase.co/functions/v1`
- `CARD_PROXY_SECRET` = el mismo secreto que la Edge Function
- `NEXT_PUBLIC_SUPABASE_URL` = `https://<ref>.supabase.co`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` = clave pública anon de Supabase
- `SUPABASE_SERVICE_ROLE_KEY` = clave de servicio (solo servidor, usada en `/admin`, `/api/admin/*` y el borrado total de `/api/mi-ficha`)
- `NEXT_PUBLIC_CARD_BASE_URL` = `https://moto-qr-phi.vercel.app` (dominio que se imprime en los QRs; sin un dominio HTTPS, `/admin` no genera lotes)

## Convenciones

- **Commits**: [Conventional Commits](https://www.conventionalcommits.org/es/) (`feat:`, `fix:`, `chore:`, `docs:`, `test:`…).
- **TypeScript strict** en todos los paquetes; nada de `any` implícitos.
- **Privacidad**: `console` está prohibido en el código de la app; nunca se loguean datos médicos.
- **OpenSpec**: todo cambio pasa por `openspec/changes/` y se valida con `npx @fission-ai/openspec validate --all --strict`.
