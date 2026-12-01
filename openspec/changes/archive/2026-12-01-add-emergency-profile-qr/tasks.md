# Tasks

## 1. Base del monorepo y calidad

- [x] 1.1 Crear el monorepo pnpm con `apps/mobile`, `apps/web` y `packages/shared`, TypeScript strict en todos; verificar que `pnpm -r typecheck` pasa
- [x] 1.2 Configurar ESLint, Prettier, Jest y commitlint (Conventional Commits); verificar que `pnpm lint` y `pnpm test` corren en verde sobre un test de ejemplo
- [x] 1.3 Agregar GitHub Actions con lint, typecheck y test en cada PR; verificar con un PR de prueba que el workflow corre
- [x] 1.4 Escribir `README.md` con requisitos (Node >= 22.20), comandos y el flujo OpenSpec; verificar que los comandos documentados funcionan tal cual

## 2. Dominio compartido (`packages/shared`)

- [x] 2.1 Definir esquemas Zod de la ficha (grupo sanguíneo incluido "desconocido", contactos 1–3, teléfono E.164, fecha de nacimiento no futura) con tests de casos válidos e inválidos
- [x] 2.2 Definir el modelo de visibilidad por campo con los valores públicos por defecto; verificar con test que una ficha nueva solo expone los campos vitales
- [x] 2.3 Implementar `toPublicProjection(profile)`; verificar con tests que ningún campo privado aparece en la salida
- [x] 2.4 Implementar `encodeQrText(projection, url)` con el formato del diseño, límite de 350 bytes UTF-8 y recorte por prioridad; verificar con tests de tabla (límite, acentos, recorte, "ver ficha completa")
- [x] 2.5 Implementar el generador de identificador base62 de 22 caracteres con CSPRNG; verificar con tests de longitud, alfabeto y no repetición en 10.000 generaciones
- [x] 2.6 Verificar cobertura >= 80% en `packages/shared` con `pnpm --filter shared test --coverage`

## 3. Backend (Supabase)

- [x] 3.1 Crear migración de la tabla `public_cards` con RLS (dueño escribe su fila, sin listado público); verificar con tests de políticas que otro usuario no puede leer ni escribir
- [x] 3.2 Implementar la Edge Function `GET /card/:id` con respuesta genérica para inexistente o revocado; verificar con tests que ambos casos devuelven la misma respuesta
- [x] 3.3 Agregar rate limiting por IP a la función; verificar con un test que la solicitud excedente es rechazada
- [x] 3.4 Implementar upsert de la proyección, revocación y borrado total del dueño; verificar con tests que tras revocar o borrar la lectura pública no devuelve datos
- [x] 3.5 Documentar el entorno local de Supabase en `README.md`; verificar levantándolo desde cero con los pasos escritos

## 4. Ficha web pública (`apps/web`)

- [x] 4.1 Crear la ruta `/e/[id]` con SSR que consume la Edge Function; verificar con Playwright que muestra la ficha de un id válido
- [x] 4.2 Maquetar en alto contraste con datos vitales primero, botón "Llamar" por contacto, fecha de actualización y descargo; verificar con Playwright el orden de la información y el enlace `tel:`
- [x] 4.3 Agregar cabeceras `noindex, nofollow` y `no-store` y la página genérica de "ficha no disponible"; verificar con Playwright las cabeceras y la misma página para inexistente y revocado
- [x] 4.4 Verificar accesibilidad (axe, WCAG AA) y carga de datos vitales en < 2 s con red 3G simulada en Playwright

## 5. App móvil: consentimiento y ficha (`apps/mobile`)

- [x] 5.1 Crear la app Expo con Expo Router, i18n (es) y estructura por features; verificar que abre en Android (dev build). iOS queda fuera de alcance por ahora
- [x] 5.2 Implementar la pantalla de consentimiento y descargo que bloquea la carga hasta aceptar; verificar con test de RNTL ambos caminos (aceptar y rechazar)
- [x] 5.3 Implementar el almacenamiento local cifrado (SQLite + clave en SecureStore); verificar con test que la ficha persiste y se lee sin conexión
- [x] 5.4 Implementar el formulario de la ficha con React Hook Form + Zod compartido, incluido contactos 1–3; verificar con tests de RNTL que muestra errores por campo y respeta el límite de contactos
- [x] 5.5 Implementar los toggles de visibilidad por campo; verificar con test que ocultar un campo lo saca de la proyección pública

## 6. App móvil: QR y publicación

- [x] 6.1 Publicar la proyección pública al servidor con auth anónima, con reintento al recuperar conexión; verificar con test que un guardado offline se publica luego
- [x] 6.2 Mostrar el QR (nivel Q) generado con `encodeQrText`; verificar con test que el contenido coincide con la proyección y con un lector real en un dispositivo
- [x] 6.3 Implementar "Regenerar QR" con confirmación; verificar con test que cambia el id y que el link anterior muestra "ficha no disponible"
- [x] 6.4 Avisar de reimpresión cuando cambian datos públicos vitales; verificar con test de RNTL que el aviso aparece al agregar una alergia
- [x] 6.5 Exportar el QR como imagen para imprimir y como fondo de pantalla; verificar que la imagen se comparte y se escanea impresa a 5 cm
- [x] 6.6 Implementar "Borrar todos mis datos"; verificar con test que borra lo local, llama al borrado remoto y el link deja de mostrar datos

## 7. Verificación integral

- [x] 7.1 Flujo E2E con Maestro: consentimiento → cargar ficha → generar QR → abrir link → ficha web correcta
- [x] 7.2 Prueba de campo con el sticker impreso: sin conexión los datos vitales se leen en el texto impreso; con conexión, la cámara nativa de un celular Android sin la app abre la ficha (ajustado al diseño del §5: el QR lleva solo el link)

## 8. Ajuste por la prueba de campo: QR solo con el link

- [x] 8.1 Reemplazar `encodeQrText` por `buildVitalSummary(projection)` en `shared` (líneas de texto para imprimir, sin URL, con recorte por prioridad); verificar con tests de tabla (límite, acentos, recorte, privados excluidos)
- [x] 8.2 La app muestra un QR con solo la URL y, debajo, el resumen vital que se imprime; verificar con tests de RNTL que el valor del QR es exactamente la URL
- [x] 8.3 El sticker para imprimir y el fondo de pantalla incluyen el QR y el resumen vital como texto; el aviso de reimpresión considera texto y link; verificar exportando en el celular y decodificando el QR (solo URL)
- [x] 8.4 Escanear el sticker nuevo impreso con la cámara nativa de un celular **sin** la app instalada y verificar que abre la ficha

## Workflow follow-up

- Archivar el cambio con `openspec archive add-emergency-profile-qr` cuando la revisión esté aprobada.
- Definir el dominio corto y el nombre comercial (preguntas abiertas del diseño).
- Probar el sticker con la cámara de un iPhone (la app iOS está fuera de alcance, pero quien asista en un accidente puede tener uno).
