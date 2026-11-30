# Spec Delta

## Purpose

Genera el QR híbrido del motociclista: datos vitales legibles sin internet más un link opaco y revocable a la ficha pública completa.

## ADDED Requirements

### Requirement: Contenido offline legible por cualquier lector
El QR MUST contener texto plano legible por la cámara nativa de Android e iOS o por cualquier lector genérico, sin necesitar la app ni internet, con los campos públicos vitales y el link a la ficha.

#### Scenario: Escaneo sin conexión
- **GIVEN** un QR generado con grupo sanguíneo, alergias y contacto principal públicos
- **WHEN** alguien lo escanea con la cámara de un celular sin conexión
- **THEN** ve en pantalla el encabezado de emergencia, el grupo sanguíneo, las alergias y el teléfono del contacto principal

#### Scenario: Escaneo con conexión
- **WHEN** alguien escanea el QR con conexión y abre el link
- **THEN** se abre la ficha pública completa

### Requirement: Solo datos públicos en el QR
El QR MUST incluir únicamente campos marcados como públicos y nunca datos marcados como privados.

#### Scenario: Campo privado excluido
- **GIVEN** la medicación habitual marcada como privada
- **WHEN** se genera el QR
- **THEN** el texto del QR no contiene la medicación

### Requirement: Tamaño y robustez del QR
El QR MUST seguir siendo legible si se daña parcialmente (corrección de errores alta) y su contenido offline MUST respetar un límite de tamaño; si los datos públicos lo exceden, el sistema SHALL recortarlos por prioridad e indicar "ver ficha completa".

#### Scenario: Datos que exceden el límite
- **WHEN** las alergias y condiciones públicas superan el límite de tamaño del contenido offline
- **THEN** el sistema incluye primero grupo sanguíneo, alergias y contacto principal, recorta el resto y agrega la indicación de ver la ficha completa

#### Scenario: Sticker parcialmente dañado
- **WHEN** se escanea un QR impreso con una parte rayada dentro del margen de corrección de errores
- **THEN** el lector obtiene el contenido completo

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

### Requirement: QR actualizado al cambiar la ficha
El sistema SHALL avisar cuando un cambio en los datos públicos vitales hace que el QR impreso quede desactualizado en su parte offline.

#### Scenario: Cambio de alergia
- **WHEN** el usuario agrega una alergia pública
- **THEN** el sistema actualiza el QR en la app y avisa que conviene reimprimir el sticker

### Requirement: Exportar el QR
El sistema SHALL permitir exportar el QR como imagen para imprimir y como fondo de pantalla de bloqueo con el texto "EMERGENCIA – escanear".

#### Scenario: Exportar para sticker
- **WHEN** el usuario elige "Exportar para imprimir"
- **THEN** el sistema genera una imagen de alta resolución con margen blanco y la comparte con el menú del sistema
