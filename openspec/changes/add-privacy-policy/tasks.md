# Tasks

## 1. Contenido de la política

- [x] 1.1 Crear el módulo con las secciones de la política (responsable, datos médicos y email de Google y dónde se guardan, finalidad y base legal, transferencia internacional, conservación, derechos y cómo ejercerlos desde `/mi-ficha`, autoridad de control, fecha), `PRIVACY_CONTROLLER` con valores por completar y `PRIVACY_REVIEWED = false`; verificar con un test unitario que están todas las secciones exigidas por la spec y que, sin datos del responsable o sin revisión, se marca como borrador
- [x] 1.2 **(vos)** Completar los datos del responsable (nombre, email de contacto, ciudad); verificar que el test de 1.1 deja de reportar datos faltantes

## 2. Página web

- [x] 2.1 Agregar la página `/privacidad` (estática, estilo oscuro deportivo, Barlow Condensed, aviso de borrador visible si corresponde); verificar con Playwright en viewport móvil que muestra las secciones y la fecha, que no fija cookies y que pasa el chequeo de contraste WCAG 2.1 AA
- [x] 2.2 Enlazar la política en el pie de `/e/[id]` y en la página de ficha no disponible; verificar con Playwright que desde una ficha (API falsa) y desde un id inexistente el enlace lleva a `/privacidad`
- [x] 2.3 Configurar las cabeceras de `/privacidad`: indexable y con caché pública, sin tocar el `noindex` y el `no-store` de `/e/*`; verificar las cabeceras con Playwright o `curl` contra el build

## 3. Verificación en producción

- [ ] 3.1 Mergear y verificar en producción que `https://moto-qr-phi.vercel.app/privacidad` responde 200, es indexable y que el pie de `/e/[id]` y de un id inexistente enlazan a la política
- [ ] 3.2 **(vos)** Hacer revisar el texto por un abogado; con su visto bueno, poner `PRIVACY_REVIEWED = true` y verificar que desaparece el aviso de borrador

## Workflow follow-up

- Evaluar el registro de la base de datos ante la AAIP (trámite del responsable).
- Usar la URL publicada de `/privacidad` al configurar la pantalla de consentimiento de Google OAuth en `pregenerated-qr-pwa`.
