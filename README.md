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

CI (`.github/workflows/ci.yml`) corre formato, lint, typecheck, tests y la validación de OpenSpec en cada PR.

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
