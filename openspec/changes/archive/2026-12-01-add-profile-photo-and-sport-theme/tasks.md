# Tasks

## 1. Paleta compartida e identidad visual base

- [x] 1.1 Crear `packages/shared/src/theme/palette.ts` con la paleta "oscuro deportivo" y `contrastRatio` (fórmula WCAG); verificar con tests que todos los pares texto/fondo usados cumplen ≥ 4,5:1 (≥ 3:1 en texto grande)
- [x] 1.2 Web: generar las variables CSS desde la paleta, quitar el tema claro y agregar Barlow Condensed con `next/font/google`; verificar con los E2E de Playwright (axe WCAG 2.1 AA sin violaciones, también con el celular en tema claro) y que el grupo sanguíneo se ve sin scroll
- [x] 1.3 App: `theme.ts` desde la paleta, `userInterfaceStyle: "dark"`, encabezados oscuros, tarjetas, íconos y Barlow Condensed en títulos y datos vitales; verificar con los tests de RNTL existentes y capturas en el celular de cada pantalla
- [x] 1.4 Verificar que el sticker exportado sigue siendo blanco con QR negro: exportar en el celular y decodificar con jsQR

## 2. Dominio compartido

- [x] 2.1 Agregar el campo de visibilidad `photo` (privado por defecto) y `hasPhoto` en `publicProjectionSchema` y `toPublicProjection`; verificar con tests que `hasPhoto` solo aparece si la foto existe y es pública

## 3. Backend: Storage y foto en la lectura pública

- [x] 3.1 Habilitar `storage-api` en la config local y crear con una migración el bucket privado `card-photos` (solo JPEG, máx. 300 KB) con políticas por dueño; verificar con tests de integración que el dueño sube y borra su foto, otro usuario no puede leerla, reemplazarla ni borrarla, y anon no puede listar ni leer
- [x] 3.2 `get_public_card` devuelve el `owner` y la Edge Function sirve la imagen en `GET /card/<id>/photo` solo si `hasPhoto`, sin exponer el dueño ni la ruta en Storage; verificar con tests unitarios del handler e integración (con foto pública se entrega; con privada, sin archivo o revocada, 404 genérico)
- [x] 3.3 Ajustar el job de CI del backend para levantar Storage y verificar que el job pasa. Verificado: el job "Tests de integración del backend" pasa en el CI de los PR #9 a #15

## 4. App: foto del perfil

- [x] 4.1 Selector de foto (galería y cámara) con `expo-image-picker` y procesamiento con `expo-image-manipulator` (512×512, JPEG, sin EXIF), guardado en la base cifrada; verificar con tests del módulo de procesamiento y del almacenamiento, y en el celular que la imagen guardada no tiene metadatos GPS
- [x] 4.2 Mostrar la foto en la ficha y en el inicio, con "Cambiar foto" y "Quitar foto" (con confirmación) y manejo de permisos denegados; verificar con tests de RNTL
- [x] 4.3 Interruptor de visibilidad "Foto" (privado por defecto); verificar con test que una foto nueva queda privada
- [x] 4.4 Publicador: subir la foto antes de publicar si es pública y cambió (hash), borrarla si deja de ser pública o se quita, y reintentar sin conexión; verificar con tests del publicador con una API falsa
- [x] 4.5 Borrado total: borrar la foto del servidor antes de `delete_my_cards` y del celular; verificar con tests
- [x] 4.6 Consentimiento versión 2 que menciona la foto; verificar con test que un usuario con la versión 1 vuelve a ver el aviso
- [x] 4.7 Verificar que el sticker y el fondo de pantalla exportados no incluyen la foto aunque sea pública (test de los componentes de exportación)

## 5. Web: foto en la ficha pública

- [x] 5.1 Ruta `/e/<id>/foto` que reenvía la imagen de la Edge Function, con `no-store` y `noindex`, y la ficha la muestra junto al encabezado con texto alternativo; verificar con Playwright (con foto, sin foto y ficha inexistente, usando la API falsa)

## 6. Verificación integral

- [x] 6.1 En el celular: agregar foto, hacerla pública, abrir la ficha web y ver la foto; volverla privada y comprobar que desaparece de la web; borrar todo y comprobar que la foto ya no está en Storage
- [x] 6.2 Actualizar el flujo de Maestro con la foto y el estilo nuevo, y correrlo en el celular. Verificado el 2026-12-01 en el Samsung A13: el flujo completo pasa (foto de la galería con recorte, ficha, QR publicado, foto hecha pública, link abierto) y el backend local confirma `hasPhoto` y sirve la foto. Las fallas intermitentes venían del teclado abierto, que tapaba botones (el toque en "O+" escribía en el nombre); el flujo ahora lo cierra con Enter antes de tocarlos

## Workflow follow-up

- Archivar el cambio con `openspec archive add-profile-photo-and-sport-theme` cuando la revisión esté aprobada.
