# Design

## Context

Proyecto nuevo, sin código previo. Motivación y alcance en `proposal.md`; requisitos en `specs/`. Restricciones que más pesan en el diseño:

- Los datos son de salud (sensibles) y el QR los expone a cualquiera que lo vea.
- El escaneo ocurre en ruta, a menudo sin señal y con un celular ajeno sin nuestra app.
- El QR va impreso en un casco: puede rayarse, mojarse o verse con poca luz.

## Goals / Non-Goals

**Goals:**
- Local-first: la app funciona completa sin internet; el servidor solo publica la ficha.
- El servidor nunca recibe campos marcados como privados.
- Lógica de dominio (validación, proyección pública, codificación del QR) en un paquete puro, compartido y con tests.

**Non-Goals:**
- Recuperar la ficha si el usuario pierde el celular (requiere cuentas; queda para un cambio futuro).
- Panel de administración o analíticas de escaneos.

## Decisions

### 1. Monorepo pnpm: `apps/mobile`, `apps/web`, `packages/shared`
`packages/shared` contiene los esquemas Zod, `toPublicProjection(profile)` y `encodeQrText(projection, url)`. App y web consumen lo mismo, así la regla "solo campos públicos" vive en un único lugar.
- Alternativa: repos separados → duplicación de esquemas y riesgo de que diverjan.

### 2. Local-first con proyección pública publicada
La ficha completa vive solo en el dispositivo (SQLite vía `expo-sqlite` con la clave de cifrado en `expo-secure-store`). Al guardar, la app calcula la **proyección pública** (solo campos públicos) y la publica al servidor; es lo único que el servidor almacena.
- Alternativa: guardar la ficha completa en el servidor y filtrar al leer → un bug o una filtración expondría datos privados. Rechazada.

### 3. Backend: Supabase (Postgres + Auth anónima + Edge Functions)
- Auth anónima identifica al dispositivo sin pedir email (fuera de alcance tener cuentas).
- Tabla `public_cards(card_id text pk, owner uuid, payload jsonb, updated_at, revoked_at)` con Row Level Security: el dueño escribe solo su fila; nadie lista la tabla.
- La lectura pública pasa solo por una Edge Function `GET /card/:id` que devuelve una fila por id, con rate limiting y la misma respuesta genérica para inexistente o revocado.
- Región más cercana disponible (São Paulo) para latencia.
- Alternativa: backend propio (Node + Postgres) → más control pero más operación; se puede migrar luego porque el contrato es una sola función de lectura y un upsert.

### 4. Ficha web: Next.js (App Router) con renderizado en el servidor
SSR sin JavaScript necesario para leer los datos vitales (rápido en 3G), cabeceras `X-Robots-Tag: noindex, nofollow`, `Cache-Control: no-store`. Dominio corto propio (ej. `mqr.ar/e/<id>`) para que el QR sea más chico.
- Alternativa: Expo Router web → bundle más pesado, peor para el objetivo de < 2 s.

### 5. Formato del QR: solo el link; datos vitales impresos como texto
El QR contiene **únicamente la URL** de la ficha (`https://mqr.ar/e/<id>`). Los datos vitales públicos se imprimen como **texto** en el sticker y en el fondo de pantalla, junto al QR, por ejemplo:

```
EMERGENCIA MÉDICA – escanear
Sangre: O+
Alergias: Penicilina
Condiciones: Diabetes tipo 1
Contacto: Maria (esposa) +5491155550000
Nombre: Juan P.
```

**Por qué (prueba de campo, 2026-12-01):** la primera versión metía ese texto dentro del QR. En un celular sin la app, la cámara detectaba el QR pero mostraba "no hay ninguna app que pueda usar el QR": muchas cámaras nativas solo abren QR que son una URL. Un QR de solo link lo abre cualquier cámara. Además, sin conexión el texto impreso se lee a simple vista, sin depender de ningún celular. La exposición de datos no cambia: el texto del QR ya era legible por cualquiera.

Corrección de errores nivel **Q** (~25% recuperable). Como el QR solo lleva la URL, queda mucho menos denso y se escanea mejor de lejos o rayado. El resumen impreso se arma en `shared` (`buildVitalSummary`) con recorte por prioridad (sangre, alergias y contacto primero) y un límite de bytes, testeado con tablas de casos.
- Alternativas: texto + URL dentro del QR (versión anterior: falla en cámaras nativas que solo abren URLs); datos dentro de la URL (algunas cámaras cortan la vista previa del link); dos QR, uno de texto y otro de link (el de texto falla igual).

### 6. Identificador del link
22 caracteres base62 generados con un CSPRNG (~131 bits). Regenerar crea un id nuevo y marca el anterior con `revoked_at`; la Edge Function trata revocado igual que inexistente.

### 7. Calidad
TypeScript strict, ESLint + Prettier, Jest (shared y mobile) con React Native Testing Library, Playwright para la ficha web, Maestro para E2E móvil, GitHub Actions con lint/typecheck/test en cada PR, Conventional Commits.

## Risks / Trade-offs

- [El sticker impreso queda desactualizado (texto impreso o link regenerado)] → aviso al cambiar datos vitales y fecha de impresión visible en la app.
- [Pérdida del celular = pérdida de control de la ficha publicada] → el link sigue mostrando datos útiles; documentar el riesgo y planear cuentas en un cambio futuro.
- [Cualquiera que fotografíe el QR ve los datos públicos] → minimización por defecto y regeneración del link; el texto offline no puede revocarse, se advierte en el consentimiento.
- [Rate limiting en Edge Functions es básico] → límite por IP en la función y monitoreo; mover a un WAF si hay abuso.
- [Caracteres no ASCII aumentan el tamaño] → contar bytes UTF-8, no caracteres, en los tests de límite.

## Migration Plan

Primer despliegue, sin migración de datos. Orden: `packages/shared` → backend (esquema + RLS + función) → ficha web → app móvil. Rollback: la app funciona offline aunque el backend falle; la web se revierte al deploy anterior.

## Open Questions

- Dominio corto definitivo para los links.
- Nombre comercial final de la app (se usa "MotoQR" como provisorio).
