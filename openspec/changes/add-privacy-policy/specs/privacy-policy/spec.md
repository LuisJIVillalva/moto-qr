# Spec Delta

## Purpose

Que el titular y quien escanea el QR puedan leer, en lenguaje simple, qué hace MotoQR con los datos de salud y la cuenta del titular, dónde se guardan y cómo ejercer sus derechos según la Ley 25.326.

## ADDED Requirements

### Requirement: Política de privacidad pública
El sistema MUST publicar la política de privacidad en `/privacidad` de la web (`apps/web`), en español, sin login, sin cookies ni analítica, legible en un celular y con contraste WCAG 2.1 AA. Mientras falten los datos del responsable o la revisión legal, la página MUST mostrar un aviso visible de borrador.

#### Scenario: Abrir la política desde cualquier navegador
- **WHEN** alguien abre `/privacidad` en un navegador móvil sin cuenta
- **THEN** ve la política completa en español con la fecha de última actualización y contraste accesible
- **AND** la respuesta no fija cookies

#### Scenario: Datos del responsable sin completar
- **WHEN** la política se publica sin datos del responsable o sin revisión legal confirmada
- **THEN** la página muestra un aviso visible de que es un borrador pendiente de revisión

### Requirement: Contenido obligatorio de la política
La página `/privacidad` MUST explicar en lenguaje simple: el responsable y contacto; los datos tratados (datos médicos y foto opcional cargados por el titular, email de Google para autenticarlo y hash de IP para limitar pedidos) y dónde se guardan (Supabase en Brasil y Vercel); finalidad; consentimiento expreso; transferencia internacional; conservación; derechos desde `/mi-ficha`; autoridad de control (AAIP); y fecha de última actualización.

#### Scenario: Verificar secciones exigidas por la Ley 25.326
- **WHEN** el titular o quien escanea lee `/privacidad`
- **THEN** encuentra responsable, datos tratados (incluyendo el uso exclusivo del email de Google para gestionar la ficha), finalidad, base legal, transferencia internacional, conservación, derechos, AAIP y fecha

#### Scenario: Ejercer derechos desde la web
- **WHEN** el titular lee la sección de derechos
- **THEN** la política explica que desde `/mi-ficha` puede editar su ficha, quitar su foto, reemplazar su sticker o usar "Borrar todos mis datos" para eliminar la ficha y la foto del servidor y revocar el QR

### Requirement: Enlace a la política desde la ficha pública
El pie de cada ficha pública (`/e/[id]`) y de la página de ficha no disponible MUST enlazar a `/privacidad`.

#### Scenario: Quien escanea quiere saber qué se hace con los datos
- **WHEN** alguien abre una ficha pública y toca "Política de privacidad" en el pie
- **THEN** se abre `/privacidad` en la misma web

#### Scenario: Ficha no disponible
- **WHEN** alguien abre un link de una ficha inexistente o revocada
- **THEN** la página genérica de "no disponible" también enlaza a `/privacidad`, sin revelar si la ficha existió
