# Spec Delta

## ADDED Requirements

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
