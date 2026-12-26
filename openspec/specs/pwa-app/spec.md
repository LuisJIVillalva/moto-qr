# pwa-app Specification

## Purpose

Convierte `apps/web` en una aplicación web progresiva (PWA) instalable desde el navegador con autenticación del titular mediante Google Login, reemplazando por completo la aplicación móvil nativa (`apps/mobile`).

## Requirements

### Requirement: Autenticación del titular con Google
El sistema SHALL permitir al titular iniciar y cerrar sesión mediante Google Login (Supabase Auth OAuth) en `apps/web` para activar un QR `unclaimed`, acceder a `/mi-ficha`, editar su ficha médica y foto, reemplazar su sticker o borrar todos sus datos. La sesión MUST persistir en cookies seguras (HTTP-only cuando aplique al flujo SSR) y conservar la ruta de retorno tras el callback (por ejemplo, volver a `/e/<card_id>` tras autenticarse al activar).

#### Scenario: Inicio de sesión desde un QR sin activar
- **GIVEN** un comprador sin sesión que abre `/e/<card_id>` de un QR `unclaimed`
- **WHEN** toca "Continuar con Google" y completa el login en Google
- **THEN** regresa autenticado a `/e/<card_id>` listo para aceptar el consentimiento y cargar su ficha

#### Scenario: Acceso a `/mi-ficha` sin sesión
- **WHEN** alguien abre `/mi-ficha` sin haber iniciado sesión
- **THEN** el sistema muestra la pantalla de acceso con "Continuar con Google" sin exponer datos de ninguna ficha

#### Scenario: Titular autenticado sin sticker activo
- **GIVEN** un usuario autenticado con Google que nunca activó un QR (o borró su ficha anterior)
- **WHEN** abre `/mi-ficha`
- **THEN** el sistema indica que todavía no tiene un MotoQR activo y le explica que debe escanear el QR físico de su paquete para activarlo

#### Scenario: Cerrar sesión
- **WHEN** el titular toca "Cerrar sesión" en `/mi-ficha`
- **THEN** la sesión se cierra en el navegador y el acceso a `/mi-ficha` vuelve a requerir Google Login, mientras su ficha pública en `/e/<card_id>` sigue funcionando normalmente

### Requirement: Instalabilidad como PWA
`apps/web` MUST servirse como Progressive Web App instalable desde navegadores modernos (Android Chrome y Safari iOS), exponiendo un Web App Manifest válido (nombre, `short_name`, `display: standalone`, colores del tema oscuro deportivo e íconos 192x192 y 512x512 en formato estándar y maskable), metadatos de Apple Web App y un service worker registrado que responda con una pantalla clara sin conexión cuando no hay red.

#### Scenario: Instalación desde el navegador móvil
- **WHEN** un usuario abre MotoQR en un navegador compatible
- **THEN** el manifest web es válido, los íconos cargan sin error y la app cumple los criterios de instalabilidad en pantalla de inicio

#### Scenario: Apertura de la PWA sin conexión a internet
- **GIVEN** la PWA instalada o visitada previamente en el celular
- **WHEN** el usuario intenta navegar a `/mi-ficha` o a una ruta sin conexión a internet
- **THEN** el service worker muestra una página clara indicando que se necesita conexión para editar o consultar la ficha (sin romper ni cachear fichas médicas en caché compartida)

### Requirement: Retiro de la aplicación móvil nativa
El monorepo MUST operar exclusivamente con `apps/web`, `apps/backend` y `packages/shared`, sin dependencias, workspaces ni pipelines de CI correspondientes a la app móvil nativa (`apps/mobile`).

#### Scenario: Verificación de CI y workspace tras el retiro
- **WHEN** se ejecutan lint, typecheck, tests unitarios, integración de backend y E2E de web
- **THEN** todos los checks pasan sin requerir Expo, Android SDK, EAS ni Maestro
