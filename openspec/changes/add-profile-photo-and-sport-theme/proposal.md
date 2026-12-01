# Proposal

## Why

En un accidente, quien asiste necesita confirmar que la ficha que abrió es de la persona que tiene adelante; una foto lo resuelve en un segundo. Además, el equipo quiere una identidad visual propia y más moderna, coherente entre la app y la ficha web, en lugar del estilo genérico actual.

## What Changes

- **Foto del motociclista** (opcional):
  - Se carga desde la galería o se saca con la cámara, se recorta cuadrada y se achica antes de guardarla; se eliminan los metadatos (EXIF, incluida la ubicación GPS).
  - Se guarda cifrada en el celular, junto con la ficha.
  - Tiene su propio interruptor de visibilidad, **privado por defecto**. Solo si el usuario la hace pública se sube al servidor y se muestra en la ficha web.
  - Se puede cambiar o quitar; al hacerla privada o quitarla se borra del servidor. El borrado total también la borra.
  - **Nunca se imprime** en el sticker ni en el fondo de pantalla.
- **Estilo "oscuro deportivo"** en la app y en la ficha web:
  - Tema oscuro fijo: fondo casi negro, superficies grafito, acento naranja y rojo de emergencia, tipografía condensada para títulos y datos vitales, íconos.
  - Se mantiene la jerarquía de emergencia (lo vital primero, grande) y el contraste WCAG 2.1 AA.
  - El sticker para imprimir **sigue siendo claro** (blanco y negro), porque se imprime y tiene que escanearse bien.

### Fuera de alcance

- Más de una foto, edición avanzada (filtros, rotación libre) o reconocimiento facial.
- Tema claro o elección de tema por el usuario.
- Cambios en el formato del QR o del texto impreso del sticker.

### Impacto en privacidad

La foto es un dato personal que permite identificar a la persona. Por eso: privada por defecto y elección explícita para publicarla; metadatos eliminados antes de guardarla; cifrada en el celular; en el servidor, en un bucket privado al que nadie accede directamente (la Edge Function la sirve solo si es pública, sin exponer su ubicación ni el id del dueño); se borra al hacerla privada, al quitarla y con el borrado total. El consentimiento existente cubre la foto: se actualiza el texto del aviso y se pide de nuevo.

## Capabilities

### New Capabilities
- `visual-identity`: identidad visual de la app y la ficha web (tema oscuro deportivo, contraste, jerarquía visual de emergencia y sticker imprimible claro).

### Modified Capabilities
<!-- Se agregan requisitos nuevos (ADDED) a capacidades existentes; no cambia ningún requisito vigente. -->
- `emergency-profile`: foto opcional del perfil (carga, metadatos, almacenamiento, visibilidad y borrado).
- `public-emergency-card`: la ficha web muestra la foto solo si es pública.
- `emergency-qr`: la foto nunca se imprime en el sticker ni en el fondo de pantalla.

## Impact

- `packages/shared`: campo de visibilidad `photo` (privado por defecto) y marca `hasPhoto` en la proyección pública.
- `apps/backend`: habilitar Supabase Storage con un bucket privado y políticas por dueño; la función `card` sirve la foto en `/card/<id>/photo` cuando es pública; el borrado total borra también la foto.
- `apps/mobile`: selector de foto (`expo-image-picker`, `expo-image-manipulator`), subida y borrado, rediseño de todas las pantallas, fuente condensada (`expo-font` + Google Fonts).
- `apps/web`: rediseño de la ficha con la misma identidad, foto servida por la Edge Function, tests E2E y de accesibilidad actualizados.
- Consentimiento: nueva versión del aviso (se vuelve a pedir).
