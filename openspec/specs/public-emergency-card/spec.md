# public-emergency-card Specification

## Purpose

Incorpora en `/e/[id]` el flujo de activación cuando el QR está sin activar (`unclaimed`) y un enlace discreto para que el titular pueda editar su ficha, manteniendo intacta la lectura rápida sin login para emergencias.

## Requirements

### Requirement: Acceso sin login
La ficha pública MUST abrirse desde el link del QR en cualquier navegador móvil sin cuenta, login ni instalación de apps.

#### Scenario: Paramédico abre el link
- **WHEN** un paramédico abre el link de un QR vigente
- **THEN** ve la ficha pública sin pantallas intermedias

### Requirement: Llamar al contacto de emergencia
La ficha SHALL ofrecer un botón por cada contacto público que inicie una llamada telefónica.

#### Scenario: Llamar al contacto principal
- **WHEN** el usuario de la ficha toca "Llamar" en el contacto principal
- **THEN** el celular abre el marcador con ese número

### Requirement: Rendimiento y accesibilidad
La ficha MUST cargar en menos de 2 segundos en una red móvil 3G y cumplir WCAG 2.1 AA de contraste.

#### Scenario: Red lenta
- **WHEN** se abre la ficha en una conexión 3G simulada
- **THEN** los datos vitales son visibles en menos de 2 segundos

### Requirement: Privacidad de la ficha
La ficha MUST no ser indexable por buscadores, MUST no permitir enumerar fichas (entropía de 128 bits y límite de tasa por origen) y MUST mostrar el mismo mensaje genérico de "ficha no disponible" tanto para identificadores inexistentes como para identificadores revocados.

#### Scenario: Buscadores
- **WHEN** un buscador rastrea una ficha o una página de activación en `/e/<card_id>`
- **THEN** la respuesta incluye directivas `noindex` y `nofollow` y `Cache-Control: no-store`

#### Scenario: Identificador inexistente o revocado
- **WHEN** alguien abre `/e/<card_id>` con un identificador inválido, inexistente o revocado
- **THEN** ve el mismo mensaje genérico de "ficha no disponible", sin distinguir entre ambos casos

#### Scenario: Exceso de solicitudes
- **WHEN** un mismo origen hace más solicitudes que el límite permitido
- **THEN** el servidor rechaza las solicitudes excedentes temporalmente con HTTP 429

### Requirement: Descargo de responsabilidad
La ficha SHALL mostrar la fecha de última actualización y un aviso de que la información fue cargada por el titular y no reemplaza la evaluación médica.

#### Scenario: Ficha mostrada
- **WHEN** se abre cualquier ficha vigente
- **THEN** se ven la fecha de última actualización y el aviso de responsabilidad

### Requirement: Activación desde un QR sin activar
Cuando alguien abre `/e/<card_id>` correspondiente a un QR pre-generado en estado `unclaimed`, la página MUST mostrar la pantalla de activación de MotoQR (con inicio de sesión con Google) en lugar de la ficha médica o del mensaje de no disponible, sin exponer ningún dato personal ni del lote.

#### Scenario: Comprador escanea su sticker recién salido del paquete
- **GIVEN** un `card_id` válido en estado `unclaimed`
- **WHEN** el comprador escanea el QR con la cámara nativa de su celular
- **THEN** se abre `/e/<card_id>` mostrando el aviso de que el sticker está listo para activar y el botón "Continuar con Google"

#### Scenario: Comprador ya autenticado sin ficha abre su QR sin activar
- **GIVEN** un usuario autenticado con Google sin QR activo y un `card_id` en estado `unclaimed`
- **WHEN** abre `/e/<card_id>`
- **THEN** accede directamente al paso de consentimiento y carga de su ficha médica para activar ese QR

### Requirement: Acceso discreto para el titular
La ficha pública activa (`/e/<card_id>`) SHALL incluir en el pie, debajo del descargo de responsabilidad y sin interferir con la lectura de emergencia, un enlace discreto ("¿Sos el titular? Editar mi ficha") que lleve a `/mi-ficha`.

#### Scenario: Titular escanea su propio casco meses después
- **GIVEN** una ficha activa
- **WHEN** el titular abre `/e/<card_id>` y toca "¿Sos el titular? Editar mi ficha" en el pie
- **THEN** navega a `/mi-ficha`, donde puede autenticarse con Google y editar su ficha

### Requirement: Contenido priorizado y minimizado para emergencias
La ficha activa MUST mostrar arriba, en alto contraste y tipografía grande: grupo sanguíneo, alergias y condiciones críticas; luego el resto de los campos cargados por el titular. Solo SHALL mostrar campos con datos cargados por el titular.

#### Scenario: Orden de la información
- **WHEN** se abre una ficha activa con todos los campos cargados
- **THEN** grupo sanguíneo, alergias y condiciones críticas aparecen antes que cualquier otro dato

#### Scenario: Campo opcional no cargado
- **GIVEN** una ficha activa donde el titular no cargó cobertura médica
- **WHEN** se abre la ficha pública
- **THEN** la cobertura no aparece en la página ni en la respuesta del servidor

### Requirement: Foto del titular en la ficha pública
La ficha pública SHALL mostrar la foto del motociclista junto al encabezado de emergencia solo si el titular cargó una foto. La foto MUST servirse desde el servidor a partir de almacenamiento privado, sin exponer su ubicación en el almacenamiento ni ningún identificador o email del dueño.

#### Scenario: Ficha con foto cargada
- **GIVEN** una ficha activa con foto
- **WHEN** alguien abre la ficha pública
- **THEN** ve la foto con un texto alternativo que indica que es la foto del titular

#### Scenario: Ficha sin foto
- **GIVEN** una ficha activa sin foto
- **WHEN** alguien pide `/e/<card_id>/foto`
- **THEN** recibe la misma respuesta genérica que para una ficha inexistente

#### Scenario: Sin identificadores del dueño
- **WHEN** alguien abre la ficha pública o pide su foto
- **THEN** ninguna respuesta incluye el identificador del dueño, su email ni la ruta del archivo en el almacenamiento

#### Scenario: Ficha revocada con foto
- **GIVEN** una ficha revocada que tenía foto
- **WHEN** alguien abre el link anterior o pide su foto
- **THEN** ve la página genérica de "ficha no disponible", sin foto
