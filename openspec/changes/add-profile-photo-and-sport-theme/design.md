# Design

## Context

Ver `proposal.md` para el motivo. Estado actual relevante:

- La ficha completa vive cifrada en SQLite (SQLCipher) en el celular; el servidor solo guarda la proyección pública (`public_cards.payload`, máximo 8 KB). Una foto no entra ahí.
- Supabase Storage está **apagado** en `apps/backend/supabase/config.jsonc`.
- La ficha web se renderiza en el servidor (Next.js) y lee la ficha con la Edge Function `card`, que usa `service_role` solo para `get_public_card` y el rate limiting.
- La app tiene un tema claro hardcodeado en `apps/mobile/src/ui/theme.ts`; la web usa variables CSS con tema claro y oscuro según el sistema.
- El sticker exportado es blanco y debe seguir así (se imprime y se escanea).

## Goals / Non-Goals

**Goals:**
- Foto opcional, privada por defecto, sin metadatos y cifrada en el celular; publicada solo si el usuario la hace pública.
- Que nadie pueda acceder directamente a las fotos guardadas en el servidor.
- Una sola paleta para la app y la web, con contraste AA verificado por tests.

**Non-Goals:**
- Optimización de imágenes por CDN, varios tamaños de foto o caché en el borde.
- Tipografías propias o un design system completo.

## Decisions

### 1. Foto procesada en el celular: 512×512 JPEG, sin EXIF, guardada en la base cifrada
`expo-image-picker` (galería o cámara, recorte 1:1, `exif: false`) y luego `expo-image-manipulator` para reducir a 512×512 y recodificar a JPEG (calidad 0,75). La recodificación descarta todos los metadatos, incluida la ubicación GPS. El resultado (~40–70 KB) se guarda en base64 en la tabla `kv` de la base SQLCipher, junto con la ficha.
- Alternativa: guardar el archivo en el sistema de archivos de la app → quedaría fuera del cifrado de SQLCipher. Rechazada.

### 2. En el servidor: bucket privado de Supabase Storage con políticas por dueño
Se habilita Storage y se crea el bucket privado `card-photos` (solo `image/jpeg`, máximo 300 KB). Cada usuario anónimo tiene una sola foto en `<auth.uid()>/photo.jpg`. Políticas en `storage.objects`: el dueño puede subir, reemplazar y borrar su carpeta; **nadie** tiene permiso de lectura pública ni de listado. La ruta usa el id del dueño y no el de la ficha, así regenerar el link no obliga a mover la foto.
- Alternativa: guardar la foto dentro de `payload` → supera el límite de 8 KB y viajaría en cada lectura. Alternativa: bucket público → cualquiera con la URL accede para siempre. Ambas rechazadas.

### 3. Publicación: `hasPhoto` en la proyección y subida antes de publicar
Nuevo campo de visibilidad `photo` (privado por defecto) y marca `hasPhoto: true` en la proyección pública cuando la foto existe y es pública. El publicador de la app:
- si `hasPhoto` y la foto cambió (se compara un hash SHA-256), la sube **antes** de `publish_card`;
- si deja de ser pública o se quita, borra el objeto y publica sin `hasPhoto`.
El estado `publishedPhotoHash` se guarda en la publicación local. Sin conexión, todo queda pendiente como ya ocurre con la ficha.

### 4. Lectura: la Edge Function sirve la foto; la web hace de proxy
`get_public_card` pasa a devolver también el `owner` (la función solo la puede ejecutar `service_role`). La Edge Function suma la ruta `GET /card/<id>/photo`: si la ficha está activa y `payload.hasPhoto` es verdadero, descarga `<owner>/photo.jpg` del bucket privado con `service_role` y devuelve la imagen (`image/jpeg`, `no-store`, `noindex`). En cualquier otro caso responde el mismo 404 genérico que una ficha inexistente. Cuenta para el rate limiting como la ficha.

La ficha web muestra `<img src="/e/<id>/foto">`; esa ruta de Next.js pide la imagen a la Edge Function y la reenvía con las mismas cabeceras.

**Cambio respecto del plan inicial (encontrado en los tests de integración):** el plan era devolver un link firmado de 60 s. Ese link incluye la ruta del archivo, `<owner>/photo.jpg`, y la respuesta de la función es pública: expondría el id interno del dueño, que además es estable entre regeneraciones del QR (permitiría relacionar un link viejo con uno nuevo). Sirviendo la imagen desde la función no se expone nada del almacenamiento.
- Alternativa: link firmado entregado al navegador o a la web → expone el id del dueño y el host de Storage. Rechazada.

### 5. Borrado total: primero la foto, después las filas
`deleteAll` de la app borra `<uid>/photo.jpg` con la API de Storage (lo permiten las políticas del dueño) y después llama a `delete_my_cards`. Si falla el servidor, no se borra nada local (igual que hoy).

### 6. Identidad visual: paleta compartida con contraste testeado
Nuevo módulo `packages/shared/src/theme/palette.ts` con la paleta "oscuro deportivo" (fondo `#0B0B0E`, superficie `#17171D`, borde `#2C2C35`, texto `#F4F4F6`, texto secundario `#A9A9B5`, acento naranja `#FF6B1A`, rojo de emergencia `#FF3B3B`) y una función `contrastRatio` (fórmula de WCAG). Un test recorre los pares texto/fondo que usan las dos apps y exige ≥ 4,5:1 (≥ 3:1 en texto grande).
- **App**: `theme.ts` usa la paleta; `userInterfaceStyle: "dark"`; encabezados de navegación oscuros; tarjetas redondeadas; íconos de `@expo/vector-icons`; títulos y datos vitales en **Barlow Condensed** (`@expo-google-fonts/barlow-condensed`, licencia OFL).
- **Web**: el layout genera las variables CSS desde la misma paleta; se elimina el tema claro; Barlow Condensed con `next/font/google` (se descarga al compilar y se sirve desde el propio sitio, sin pedidos a Google en tiempo de ejecución).
- **Sticker**: no cambia (blanco y negro).
- Alternativa: duplicar los colores en CSS y en TypeScript → se desincronizan. Rechazada.

### 7. Consentimiento versión 2
`CONSENT_VERSION` pasa a 2 y el aviso menciona la foto. La lógica existente ya vuelve a pedir el consentimiento cuando cambia la versión.

## Risks / Trade-offs

- [Habilitar Storage hace más pesado el stack local y el job de CI del backend] → se habilita solo `storage-api` (sin `imgproxy`) y se mide el tiempo del job.
- [Fotos grandes pueden agotar memoria en celulares modestos] → se reduce a 512 px inmediatamente después de elegirla.
- [La foto sube pero `publish_card` falla] → `hasPhoto` recién se publica cuando la subida terminó; si después falla la publicación, queda pendiente y se reintenta; la foto huérfana se sobrescribe o se borra en el siguiente intento.
- [Un tema oscuro fijo puede costar leer al sol] → contraste AA verificado, rojo de emergencia brillante y tipografía grande en los datos vitales.
- [El proxy de la foto suma carga a la web] → imagen chica (≤ 70 KB) y mismo rate limiting que la ficha.

## Migration Plan

1. Migración SQL: bucket, políticas de Storage y nueva firma de `get_public_card` (con `owner`).
2. Desplegar la Edge Function `card` con `photoUrl`.
3. Desplegar la web y luego la app. Las fichas existentes no tienen `hasPhoto` y siguen funcionando igual.
Rollback: la web y la función ignoran `hasPhoto` si se revierten; el bucket puede quedar vacío sin efectos.

