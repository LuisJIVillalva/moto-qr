# Spec Delta

## ADDED Requirements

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
