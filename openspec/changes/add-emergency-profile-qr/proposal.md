# Proposal

## Why

En un accidente de moto, los primeros minutos son críticos y quien asiste (paramédico, testigo) no sabe el grupo sanguíneo, las alergias ni las condiciones médicas del motociclista, que muchas veces está inconsciente. Un QR en el casco o la moto permite acceder a esa información al instante, incluso sin señal de internet en ruta.

## What Changes

- Nueva app móvil (Expo) donde el motociclista carga su **ficha médica de emergencia**: datos personales mínimos, grupo sanguíneo y factor, alergias, patologías/condiciones, medicación habitual, contactos de emergencia, cobertura médica y si es donante de órganos.
- Control de **visibilidad por campo**: el usuario decide qué se muestra al escanear; por defecto solo lo vital.
- Generación de un **QR híbrido**:
  - datos vitales codificados dentro del QR, legibles por cualquier lector sin internet;
  - link a una ficha web pública con el perfil completo y actualizado.
- **Ficha web pública** de solo lectura, sin login, optimizada para emergencias (alto contraste, carga rápida, botón para llamar al contacto).
- Gestión del link: **revocar y regenerar** el identificador del QR.
- Exportar/compartir el QR como imagen para imprimir (sticker para casco) o usar como fondo de pantalla de bloqueo.
- Consentimiento explícito al crear la ficha y opción de **borrar todos los datos**.

### Fuera de alcance

- Detección automática de accidentes (sensores, caídas) y alertas automáticas.
- Integración con servicios de emergencia (107/911) o historias clínicas.
- Cuentas con email/contraseña, sincronización entre varios dispositivos y perfiles familiares.
- Monetización, tienda de stickers físicos y NFC.
- App para iOS (por ahora solo Android). La ficha web y el QR sí se leen desde cualquier celular, iPhone incluido.

### Impacto en privacidad

Se manejan **datos de salud** (sensibles según Ley 25.326). Los datos que van en el QR quedan expuestos a cualquiera que lo vea, por eso: minimización por defecto, elección explícita por campo, identificador opaco revocable, ficha no indexable y cifrado en reposo y en tránsito. Se muestra un descargo de responsabilidad: la app no reemplaza atención médica.

## Capabilities

### New Capabilities
- `emergency-profile`: alta, edición, visibilidad por campo, consentimiento y borrado de la ficha médica de emergencia del motociclista.
- `emergency-qr`: codificación de los datos vitales en el QR, formato del payload offline, generación del link opaco, revocación/regeneración y exportación del QR como imagen.
- `public-emergency-card`: ficha web pública de solo lectura que se abre al escanear el link del QR.

### Modified Capabilities
<!-- Ninguna: es el primer cambio del proyecto. -->

## Impact

- Código nuevo: monorepo `apps/mobile` (Expo), `apps/web` (ficha pública), `packages/shared` (esquemas Zod y codificación del QR).
- Backend nuevo para publicar la ficha y resolver el identificador del link (elección en `design.md`).
- Dependencias: Expo, expo-router, react-native-qrcode-svg (o equivalente), zod, react-hook-form, @tanstack/react-query, expo-secure-store.
- Infraestructura: dominio corto para los links, hosting de la ficha web y CI (lint, typecheck, test).
