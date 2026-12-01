# Spec Delta

## Purpose

Que el titular y quien escanea el QR puedan leer, en lenguaje simple, qué hace MotoQR con los datos de salud, dónde se guardan y cómo ejercer sus derechos según la Ley 25.326.

## ADDED Requirements

### Requirement: Política de privacidad pública
El sistema MUST publicar la política de privacidad en `/privacidad` de la ficha web, en español, sin login, sin cookies ni analítica, legible en un celular y con contraste WCAG 2.1 AA. La página MUST incluir:
- el responsable y un medio de contacto;
- los datos tratados y dónde se guardan: la ficha completa cifrada solo en el celular; la proyección pública y la foto pública en un proveedor en la nube en Brasil; un hash de la IP para limitar pedidos;
- la finalidad;
- el consentimiento expreso como base legal para datos de salud;
- la transferencia internacional;
- la conservación y la eliminación;
- los derechos de acceso, rectificación y supresión, y cómo ejercerlos desde la app;
- la autoridad de control (AAIP);
- la fecha de última actualización.

#### Scenario: Abrir la política desde cualquier navegador
- **WHEN** alguien abre `/privacidad` en un navegador móvil sin cuenta
- **THEN** ve la política completa en español, con las secciones de responsable, datos, finalidad, transferencia internacional, derechos y autoridad de control, y la fecha de última actualización
- **AND** la respuesta no fija cookies

#### Scenario: Ejercer derechos desde la app
- **WHEN** el titular lee la sección de derechos
- **THEN** la política explica que puede editar su ficha, regenerar el link y usar "Borrar todo" para eliminar la ficha publicada y la foto del servidor

#### Scenario: Datos del responsable sin completar
- **WHEN** la política se publica sin que el usuario haya completado los datos del responsable o sin revisión legal
- **THEN** la página muestra un aviso visible de que es un borrador pendiente de revisión

### Requirement: Enlace a la política desde la app
La pantalla de consentimiento MUST ofrecer un enlace a la política de privacidad que se abre en el navegador. Al cambiar el aviso, el sistema MUST volver a pedir el consentimiento una vez a quien ya lo había aceptado.

#### Scenario: Leer la política antes de aceptar
- **WHEN** el usuario está en la pantalla de consentimiento y toca "Política de privacidad"
- **THEN** se abre `/privacidad` de la ficha web en el navegador, y al volver sigue en la pantalla de consentimiento sin haber aceptado

#### Scenario: Usuario que aceptó la versión anterior
- **WHEN** un usuario que aceptó la versión anterior del consentimiento abre la app actualizada
- **THEN** ve de nuevo la pantalla de consentimiento con el enlace, y su ficha guardada en el celular se conserva

#### Scenario: Sin conexión
- **WHEN** el usuario toca el enlace sin conexión a internet
- **THEN** la app no se bloquea ni pierde el consentimiento en curso; el navegador muestra su propio error de red

### Requirement: Enlace a la política desde la ficha pública
El pie de cada ficha pública y de la página de ficha no disponible MUST enlazar a `/privacidad`.

#### Scenario: Quien escanea quiere saber qué se hace con los datos
- **WHEN** alguien abre una ficha pública y toca "Política de privacidad" en el pie
- **THEN** se abre `/privacidad` en la misma web

#### Scenario: Ficha no disponible
- **WHEN** alguien abre un link de una ficha inexistente o revocada
- **THEN** la página genérica de "no disponible" también enlaza a la política, sin revelar si la ficha existió
