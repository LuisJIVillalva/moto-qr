# emergency-profile Specification

## Purpose
Permite al motociclista cargar, mantener y controlar su ficha médica de emergencia, decidiendo qué datos se exponen a quien escanee su QR.

## Requirements

### Requirement: Consentimiento antes de cargar datos de salud
El sistema MUST pedir consentimiento explícito e informado antes de guardar cualquier dato médico, explicando que los datos marcados como públicos podrán ser vistos por quien escanee el QR.

#### Scenario: Primer uso sin consentimiento
- **WHEN** el usuario abre la app por primera vez
- **THEN** el sistema muestra el aviso de privacidad y el descargo de responsabilidad médica
- **AND** no permite cargar datos médicos hasta que el usuario acepte

#### Scenario: Usuario rechaza el consentimiento
- **WHEN** el usuario rechaza el aviso de privacidad
- **THEN** el sistema no guarda ningún dato y permite volver a leer el aviso

### Requirement: Carga de la ficha médica de emergencia
El sistema SHALL permitir cargar y editar: nombre para mostrar, fecha de nacimiento, grupo sanguíneo y factor, alergias, patologías o condiciones, medicación habitual, cobertura médica con número de afiliado, donante de órganos y observaciones.

#### Scenario: Guardar una ficha válida
- **WHEN** el usuario completa nombre y grupo sanguíneo y guarda
- **THEN** el sistema guarda la ficha y la muestra como completa para generar el QR

#### Scenario: Grupo sanguíneo desconocido
- **WHEN** el usuario elige "No sé" como grupo sanguíneo
- **THEN** el sistema guarda la ficha y muestra "Grupo sanguíneo desconocido" en las vistas de emergencia

#### Scenario: Valor inválido
- **WHEN** el usuario ingresa un teléfono con formato inválido o una fecha de nacimiento futura
- **THEN** el sistema impide guardar y muestra un mensaje junto al campo con el error

### Requirement: Contactos de emergencia
El sistema SHALL permitir registrar entre 1 y 3 contactos de emergencia con nombre, relación y teléfono, ordenados por prioridad.

#### Scenario: Agregar contacto principal
- **WHEN** el usuario agrega su primer contacto
- **THEN** el sistema lo marca como contacto principal

#### Scenario: Límite de contactos
- **WHEN** el usuario ya tiene 3 contactos e intenta agregar otro
- **THEN** el sistema no permite agregarlo e indica el límite

### Requirement: Visibilidad por campo
El sistema MUST permitir al usuario elegir, campo por campo, si se muestra al escanear el QR. Por defecto SHALL ser públicos solo: nombre para mostrar, grupo sanguíneo, alergias, condiciones críticas y contacto principal.

#### Scenario: Valores por defecto
- **WHEN** el usuario crea una ficha nueva
- **THEN** solo los campos vitales por defecto quedan marcados como públicos

#### Scenario: Ocultar un campo
- **WHEN** el usuario marca la cobertura médica como privada
- **THEN** la cobertura no aparece en el QR ni en la ficha pública

### Requirement: Almacenamiento seguro en el dispositivo
El sistema MUST guardar la ficha cifrada en el dispositivo y la ficha MUST estar disponible sin conexión a internet.

#### Scenario: Uso sin conexión
- **WHEN** el usuario abre la app sin conexión
- **THEN** puede ver y editar su ficha y ver su QR

### Requirement: Borrado total de datos
El sistema SHALL permitir borrar la ficha y todos los datos asociados, tanto en el dispositivo como en el servidor, y revocar el link público.

#### Scenario: Borrado confirmado
- **WHEN** el usuario confirma "Borrar todos mis datos"
- **THEN** el sistema elimina la ficha local y remota
- **AND** el link del QR anterior deja de mostrar datos

### Requirement: Foto opcional del perfil
El sistema SHALL permitir agregar una foto del motociclista desde la galería o la cámara, recortada cuadrada y reducida a un tamaño máximo, y SHALL permitir cambiarla o quitarla.

#### Scenario: Agregar foto desde la galería
- **WHEN** el usuario elige "Agregar foto" y selecciona una imagen de la galería
- **THEN** el sistema la recorta cuadrada, la reduce y la muestra en su ficha

#### Scenario: Quitar la foto
- **GIVEN** una ficha con foto
- **WHEN** el usuario elige "Quitar foto" y confirma
- **THEN** la ficha queda sin foto en el celular y en el servidor

#### Scenario: Permiso de cámara o galería denegado
- **WHEN** el usuario niega el permiso de cámara o de galería
- **THEN** el sistema explica que lo puede habilitar en los ajustes y la ficha sigue funcionando sin foto

### Requirement: Foto sin metadatos y cifrada en el dispositivo
El sistema MUST eliminar los metadatos de la imagen (EXIF, incluida la ubicación GPS) antes de guardarla, y MUST guardar la foto cifrada en el dispositivo junto con la ficha.

#### Scenario: Foto con ubicación
- **GIVEN** una foto de la galería con coordenadas GPS en sus metadatos
- **WHEN** el usuario la agrega a su ficha
- **THEN** la imagen guardada y la publicada no contienen metadatos de ubicación

#### Scenario: Uso sin conexión
- **WHEN** el usuario abre la app sin conexión
- **THEN** ve su foto en la ficha

### Requirement: Foto privada por defecto
La foto MUST tener su propio control de visibilidad, privado por defecto. Solo una foto marcada como pública SHALL subirse al servidor; al volverla privada MUST borrarse del servidor.

#### Scenario: Foto nueva
- **WHEN** el usuario agrega una foto
- **THEN** la foto queda privada y no se sube al servidor

#### Scenario: Hacer pública la foto
- **WHEN** el usuario marca la foto como pública con conexión
- **THEN** el sistema la sube al servidor y queda disponible para la ficha web

#### Scenario: Volver privada la foto
- **GIVEN** una foto pública
- **WHEN** el usuario la marca como privada
- **THEN** el sistema la borra del servidor

### Requirement: El borrado total incluye la foto
El borrado total de datos MUST eliminar también la foto del dispositivo y del servidor.

#### Scenario: Borrado con foto pública
- **GIVEN** una ficha con foto pública
- **WHEN** el usuario confirma "Borrar todos mis datos"
- **THEN** la foto deja de existir en el celular y en el servidor

### Requirement: Consentimiento actualizado por la foto
El aviso de privacidad MUST mencionar la foto, y el sistema MUST volver a pedir el consentimiento a quienes aceptaron la versión anterior del aviso.

#### Scenario: Usuario con el consentimiento anterior
- **GIVEN** un usuario que aceptó la versión anterior del aviso
- **WHEN** abre la app actualizada
- **THEN** ve el aviso nuevo, que menciona la foto, y debe aceptarlo para seguir
