# public-emergency-card Specification

## Purpose
Muestra, a quien abre el link del QR, la ficha de emergencia pública del motociclista de forma rápida, clara y sin login, protegiendo la privacidad del titular.

## Requirements

### Requirement: Acceso sin login
La ficha pública MUST abrirse desde el link del QR en cualquier navegador móvil sin cuenta, login ni instalación de apps.

#### Scenario: Paramédico abre el link
- **WHEN** un paramédico abre el link de un QR vigente
- **THEN** ve la ficha pública sin pantallas intermedias

### Requirement: Contenido priorizado para emergencias
La ficha MUST mostrar arriba, en alto contraste y tipografía grande: grupo sanguíneo, alergias y condiciones críticas; luego el resto de los campos públicos. Solo SHALL mostrar campos públicos.

#### Scenario: Orden de la información
- **WHEN** se abre una ficha con todos los campos públicos
- **THEN** grupo sanguíneo, alergias y condiciones críticas aparecen antes que cualquier otro dato

#### Scenario: Campo privado
- **GIVEN** la cobertura médica marcada como privada
- **WHEN** se abre la ficha pública
- **THEN** la cobertura no aparece en la página ni en la respuesta del servidor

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
La ficha MUST no ser indexable por buscadores, MUST no permitir enumerar otras fichas y MUST limitar la tasa de solicitudes por origen.

#### Scenario: Buscadores
- **WHEN** un buscador rastrea una ficha
- **THEN** la respuesta incluye directivas noindex y nofollow

#### Scenario: Identificador inexistente o revocado
- **WHEN** alguien abre un link con un identificador inexistente o revocado
- **THEN** ve el mismo mensaje genérico de "ficha no disponible", sin distinguir entre ambos casos

#### Scenario: Exceso de solicitudes
- **WHEN** un mismo origen hace más solicitudes que el límite permitido
- **THEN** el servidor rechaza las solicitudes excedentes temporalmente

### Requirement: Descargo de responsabilidad
La ficha SHALL mostrar la fecha de última actualización y un aviso de que la información fue cargada por el titular y no reemplaza la evaluación médica.

#### Scenario: Ficha mostrada
- **WHEN** se abre cualquier ficha vigente
- **THEN** se ven la fecha de última actualización y el aviso de responsabilidad

### Requirement: Foto en la ficha pública
La ficha pública SHALL mostrar la foto del motociclista, junto al encabezado de emergencia, solo si el usuario la marcó como pública. La foto MUST servirse desde el servidor a partir de almacenamiento privado, sin exponer su ubicación en el almacenamiento ni ningún identificador del dueño.

#### Scenario: Foto pública
- **GIVEN** una ficha con foto pública
- **WHEN** alguien abre la ficha pública
- **THEN** ve la foto con un texto alternativo que indica que es la foto del titular

#### Scenario: Foto privada
- **GIVEN** una ficha con foto privada
- **WHEN** alguien pide la foto de esa ficha
- **THEN** recibe la misma respuesta genérica que para una ficha inexistente

#### Scenario: Sin identificadores del dueño
- **WHEN** alguien abre la ficha pública o pide su foto
- **THEN** ninguna respuesta incluye el identificador del dueño ni la ruta del archivo en el almacenamiento

#### Scenario: Ficha revocada con foto
- **GIVEN** una ficha revocada que tenía foto pública
- **WHEN** alguien abre el link anterior o pide su foto
- **THEN** ve la página genérica de "ficha no disponible", sin foto
