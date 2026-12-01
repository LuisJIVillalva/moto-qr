# Tasks

## 1. Contenido de la política

- [ ] 1.1 Crear el módulo con las secciones de la política (responsable, datos y dónde se guardan, finalidad y base legal, transferencia internacional, conservación, derechos y cómo ejercerlos, autoridad de control, fecha), `PRIVACY_CONTROLLER` con valores por completar y `PRIVACY_REVIEWED = false`; verificar con un test unitario que están todas las secciones exigidas por la spec y que, sin datos del responsable o sin revisión, se marca como borrador
- [ ] 1.2 **(vos)** Completar los datos del responsable (nombre, email de contacto, ciudad); verificar que el test de 1.1 deja de reportar datos faltantes

## 2. Página web

- [ ] 2.1 Agregar la página `/privacidad` (estática, estilo oscuro deportivo, Barlow Condensed, aviso de borrador visible si corresponde); verificar con Playwright en viewport móvil que muestra las secciones y la fecha, que no fija cookies y que pasa el chequeo de contraste
- [ ] 2.2 Enlazar la política en el pie de `/e/[id]` y en la página de ficha no disponible; verificar con Playwright que desde una ficha (API falsa) y desde un id inexistente el enlace lleva a `/privacidad`
- [ ] 2.3 Configurar las cabeceras de `/privacidad`: indexable y con caché pública, sin tocar el `noindex` y el `no-store` de `/e/*`; verificar las cabeceras con Playwright o `curl` contra el build

## 3. App

- [ ] 3.1 Agregar en la pantalla de consentimiento el enlace "Política de privacidad", que abre `${EXPO_PUBLIC_CARD_BASE_URL}/privacidad` con `Linking.openURL` y no se muestra si falta la variable; verificar con un test de componente (con y sin URL) que no acepta el consentimiento al tocarlo
- [ ] 3.2 Subir `CONSENT_VERSION` a 3; verificar con un test que un usuario con consentimiento v2 vuelve a ver la pantalla y que su ficha guardada se conserva

## 4. Verificación integral

- [ ] 4.1 Mergear y verificar en producción que `https://moto-qr-phi.vercel.app/privacidad` responde 200 y que el pie de una ficha de prueba enlaza a la política (crear la ficha y borrarla al final)
- [ ] 4.2 Generar un APK con EAS, instalarlo en el celular y verificar que aparece el consentimiento v3 con el enlace, que el enlace abre la política y que la ficha previa sigue ahí
- [ ] 4.3 **(vos)** Hacer revisar el texto por un abogado; con su visto bueno, poner `PRIVACY_REVIEWED = true` y verificar que desaparece el aviso de borrador

## Workflow follow-up

- Evaluar el registro de la base de datos ante la AAIP (trámite del responsable).
