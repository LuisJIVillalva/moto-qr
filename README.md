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

CI (`.github/workflows/ci.yml`) corre formato, lint, typecheck, tests, los tests de integración del backend y la validación de OpenSpec en cada PR.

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
npx @fission-ai/openspec show add-emergency-profile-qr
npx @fission-ai/openspec validate --all --strict
```

1. **Proponer**: `proposal.md`, specs delta, `design.md` y `tasks.md`.
2. **Revisar** la propuesta antes de escribir código.
3. **Implementar** las tareas en orden, marcándolas en `tasks.md`.
4. **Archivar** (`npx @fission-ai/openspec archive <cambio>`) para fusionar las specs en `openspec/specs/`.

El contexto del proyecto (stack, buenas prácticas, privacidad) está en `openspec/config.yaml`.
