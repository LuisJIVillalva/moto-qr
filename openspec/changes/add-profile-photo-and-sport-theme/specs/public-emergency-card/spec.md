# Spec Delta

## ADDED Requirements

### Requirement: Foto en la ficha pública
La ficha pública SHALL mostrar la foto del motociclista, junto al encabezado de emergencia, solo si el usuario la marcó como pública. La foto MUST servirse desde almacenamiento privado mediante un link firmado de corta duración, sin exponer una dirección permanente.

#### Scenario: Foto pública
- **GIVEN** una ficha con foto pública
- **WHEN** alguien abre la ficha pública
- **THEN** ve la foto con un texto alternativo que indica que es la foto del titular

#### Scenario: Foto privada
- **GIVEN** una ficha con foto privada
- **WHEN** alguien abre la ficha pública
- **THEN** no ve ninguna foto y la respuesta del servidor no incluye ningún link a la foto

#### Scenario: Link vencido
- **WHEN** alguien abre el link firmado de la foto después de su vencimiento
- **THEN** el almacenamiento rechaza el pedido y no entrega la imagen

#### Scenario: Ficha revocada con foto
- **GIVEN** una ficha revocada que tenía foto pública
- **WHEN** alguien abre el link anterior
- **THEN** ve la página genérica de "ficha no disponible", sin foto
