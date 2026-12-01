# Spec Delta

## ADDED Requirements

### Requirement: La foto no se imprime
El sticker para imprimir y el fondo de pantalla MUST NOT incluir la foto, aunque sea pública: lo impreso no se puede revocar y lo ve cualquiera que mire el casco o el celular.

#### Scenario: Exportar con foto pública
- **GIVEN** una ficha con foto pública
- **WHEN** el usuario exporta el sticker para imprimir o el fondo de pantalla
- **THEN** la imagen exportada contiene el título, el QR y los datos vitales, sin la foto

#### Scenario: Sticker impreso sin conexión
- **GIVEN** un sticker impreso de una ficha con foto
- **WHEN** alguien lo mira sin conexión
- **THEN** lee los datos vitales en el texto impreso y no hay ninguna foto en el sticker
