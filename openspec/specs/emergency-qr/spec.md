# emergency-qr Specification

## Purpose
Genera el QR y el sticker de emergencia del motociclista: un QR con el link opaco y revocable a la ficha pública, que abre cualquier cámara, y los datos vitales impresos como texto para leerlos sin internet ni celular.

## Requirements

### Requirement: QR universal con el link a la ficha
El QR MUST contener únicamente el link a la ficha pública, para que lo abra la cámara nativa de cualquier celular (Android o iPhone) sin instalar ninguna app.

#### Scenario: Escaneo con un celular cualquiera
- **GIVEN** un celular sin MotoQR instalada
- **WHEN** alguien escanea el QR con la cámara nativa y con conexión
- **THEN** se ofrece abrir el link y se abre la ficha pública completa

#### Scenario: El QR no contiene texto que la cámara no sepa abrir
- **WHEN** se genera el QR
- **THEN** su contenido es exactamente la URL de la ficha, sin texto adicional

### Requirement: Datos vitales impresos junto al QR
El sticker para imprimir y el fondo de pantalla MUST mostrar, como texto legible a simple vista junto al QR, el encabezado de emergencia y los datos vitales públicos (grupo sanguíneo, alergias, condiciones críticas, contacto principal).

#### Scenario: Sin internet
- **GIVEN** un sticker impreso con grupo sanguíneo, alergias y contacto principal públicos
- **WHEN** alguien lo mira sin conexión o sin celular
- **THEN** lee el grupo sanguíneo, las alergias y el teléfono del contacto principal directamente en el sticker

### Requirement: Solo datos públicos en el QR y el sticker
El QR y el texto impreso MUST incluir únicamente campos marcados como públicos y nunca datos marcados como privados.

#### Scenario: Campo privado excluido
- **GIVEN** la medicación habitual marcada como privada
- **WHEN** se genera el sticker
- **THEN** ni el QR ni el texto impreso contienen la medicación

### Requirement: Tamaño y robustez del sticker
El QR MUST seguir siendo legible si se daña parcialmente (corrección de errores alta) y el texto impreso MUST respetar un límite de tamaño; si los datos públicos lo exceden, el sistema SHALL recortarlos por prioridad e indicar "ver ficha completa".

#### Scenario: Datos que exceden el límite
- **WHEN** las alergias y condiciones públicas superan el límite de tamaño del texto impreso
- **THEN** el sistema incluye primero grupo sanguíneo, alergias y contacto principal, recorta el resto y agrega la indicación de ver la ficha completa

#### Scenario: Sticker parcialmente dañado
- **WHEN** se escanea un QR impreso con una parte rayada dentro del margen de corrección de errores
- **THEN** el lector obtiene el link completo

### Requirement: Identificador opaco del link
El link MUST usar un identificador aleatorio de al menos 128 bits de entropía, no secuencial ni derivado de datos personales.

#### Scenario: Identificadores no adivinables
- **WHEN** se generan dos fichas consecutivas
- **THEN** sus identificadores no comparten un patrón predecible ni contienen datos del usuario

### Requirement: Revocar y regenerar el link
El sistema SHALL permitir revocar el link actual y generar uno nuevo; el link revocado MUST dejar de mostrar datos.

#### Scenario: Regenerar tras perder el casco
- **WHEN** el usuario elige "Regenerar QR"
- **THEN** el sistema genera un identificador nuevo y un QR nuevo
- **AND** al abrir el link anterior se muestra que la ficha no está disponible, sin datos

### Requirement: Sticker actualizado al cambiar la ficha
El sistema SHALL avisar cuando un cambio en los datos públicos vitales, o un link regenerado, hace que el sticker impreso quede desactualizado.

#### Scenario: Cambio de alergia
- **WHEN** el usuario agrega una alergia pública después de exportar el sticker
- **THEN** el sistema actualiza el sticker en la app y avisa que conviene reimprimirlo

### Requirement: Exportar el sticker
El sistema SHALL permitir exportar el sticker como imagen para imprimir y como fondo de pantalla de bloqueo, con el texto "EMERGENCIA – escanear", el QR y los datos vitales impresos.

#### Scenario: Exportar para imprimir
- **WHEN** el usuario elige "Exportar para imprimir"
- **THEN** el sistema genera una imagen de alta resolución con margen blanco, el QR y los datos vitales, y la comparte con el menú del sistema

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
