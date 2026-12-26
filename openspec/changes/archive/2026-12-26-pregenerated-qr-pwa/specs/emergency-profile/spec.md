# Spec Delta

## Purpose

Alinea la gestión de la ficha médica de emergencia al modelo web/PWA con Google Login y minimización pura de datos (sin app móvil nativa ni toggles de visibilidad ocultos en la nube).

## ADDED Requirements

### Requirement: Minimización de datos en la ficha
El sistema MUST almacenar en el servidor únicamente los campos que el titular decida cargar para mostrar en emergencias. Solo el nombre para mostrar y el grupo sanguíneo SHALL ser obligatorios; cualquier campo opcional dejado vacío MUST NOT guardarse ni exponerse en la ficha pública.

#### Scenario: Titular carga solo datos mínimos
- **WHEN** el titular completa únicamente nombre para mostrar y grupo sanguíneo y guarda
- **THEN** el sistema guarda solo esos campos
- **AND** al abrir la ficha pública no aparecen secciones ni valores vacíos de cobertura, medicación ni observaciones

#### Scenario: Titular borra un campo opcional existente
- **GIVEN** una ficha activa con cobertura médica cargada
- **WHEN** el titular vacía la cobertura médica y guarda
- **THEN** el campo se elimina del payload guardado en el servidor y deja de aparecer en la ficha pública

### Requirement: Foto opcional en la web
El sistema SHALL permitir agregar una foto opcional del motociclista desde el navegador (archivo o cámara del celular), recortada cuadrada y reducida dentro del límite permitido, y SHALL permitir cambiarla o quitarla desde `/mi-ficha`. Si hay foto cargada, se muestra en la ficha pública; al quitarla, se elimina del servidor.

#### Scenario: Agregar foto desde el navegador
- **WHEN** el titular selecciona una imagen al activar o editar su ficha en la web
- **THEN** el navegador la recorta cuadrada, la reduce a JPEG dentro del límite permitido y la sube al almacenamiento privado para mostrarla en la ficha pública

#### Scenario: Quitar la foto en la web
- **GIVEN** una ficha activa con foto
- **WHEN** el titular elige "Quitar foto" y guarda o confirma
- **THEN** la foto se elimina del almacenamiento del servidor y deja de mostrarse en `/e/<card_id>`

### Requirement: Foto sin metadatos EXIF
El sistema MUST eliminar todos los metadatos de la imagen (EXIF, incluida la ubicación GPS) en el navegador antes de subirla al servidor, y MUST almacenarla únicamente en el bucket privado del servidor sin dejar copias en cachés compartidas.

#### Scenario: Foto con ubicación GPS
- **GIVEN** una foto seleccionada en el navegador que contiene coordenadas GPS en sus metadatos EXIF
- **WHEN** el titular la sube a su ficha
- **THEN** la imagen recibida y almacenada en el servidor no contiene metadatos EXIF ni de ubicación

## MODIFIED Requirements

### Requirement: Consentimiento antes de cargar datos de salud
El sistema MUST pedir consentimiento explícito e informado en la web antes de guardar cualquier dato médico al activar un QR, explicando que todo lo que cargue podrá ser visto por quien escanee el sticker, que su email de Google se usa únicamente para gestionar su ficha, e incluyendo un enlace a `/privacidad` y el descargo de responsabilidad médica. El sistema SHALL registrar la versión y fecha del consentimiento aceptado.

#### Scenario: Primer uso sin consentimiento
- **WHEN** un comprador inicia sesión con Google para activar un QR sin activar por primera vez
- **THEN** el sistema muestra el aviso de privacidad con enlace a `/privacidad` y el descargo de responsabilidad médica
- **AND** no permite guardar datos médicos hasta que marque explícitamente su aceptación

#### Scenario: Usuario rechaza el consentimiento
- **WHEN** el usuario intenta guardar sin aceptar el aviso de privacidad
- **THEN** el sistema impide guardar, no activa el QR y mantiene el formulario sin enviar datos médicos al servidor

### Requirement: Carga de la ficha médica de emergencia
El sistema SHALL permitir cargar y editar desde la web (`/mi-ficha` y el flujo de activación): nombre para mostrar, fecha de nacimiento, grupo sanguíneo y factor, alergias, patologías o condiciones, medicación habitual, cobertura médica con número de afiliado, donante de órganos y observaciones. Todo lo cargado será visible al escanear el QR.

#### Scenario: Guardar una ficha válida
- **WHEN** el usuario autenticado acepta el consentimiento, completa nombre y grupo sanguíneo y guarda
- **THEN** el sistema activa o actualiza el QR con esa ficha y la deja visible inmediatamente en `/e/<card_id>`

#### Scenario: Grupo sanguíneo desconocido
- **WHEN** el usuario elige "No sé" como grupo sanguíneo
- **THEN** el sistema guarda la ficha y muestra "Grupo sanguíneo desconocido" en la ficha pública

#### Scenario: Valor inválido
- **WHEN** el usuario ingresa un teléfono con formato inválido o una fecha de nacimiento futura
- **THEN** el sistema impide guardar y muestra un mensaje junto al campo con el error

### Requirement: Borrado total de datos
El sistema SHALL permitir al titular autenticado borrar su ficha y todos los datos asociados en el servidor desde `/mi-ficha`, incluida su cuenta y su email, revocando permanentemente su QR activo. El sistema MUST NOT informar éxito si alguno de esos datos no se pudo borrar.

#### Scenario: Borrado confirmado
- **WHEN** el titular confirma "Borrar todos mis datos" en `/mi-ficha`
- **THEN** el sistema elimina el payload médico, la foto y la cuenta del servidor y marca el QR como revocado, sin vínculo con el titular
- **AND** al abrir el link del sticker anterior se muestra "ficha no disponible", sin datos y sin posibilidad de reactivarlo

### Requirement: El borrado total incluye la foto
El borrado total de datos MUST eliminar también la foto del almacenamiento del servidor antes de revocar el QR.

#### Scenario: Borrado con foto pública
- **GIVEN** una ficha activa con foto
- **WHEN** el titular confirma "Borrar todos mis datos"
- **THEN** la foto deja de existir en el servidor y cualquier pedido a `/e/<card_id>/foto` devuelve la respuesta genérica de no disponible

## REMOVED Requirements

### Requirement: Visibilidad por campo
**Reason**: Al retirar la app móvil con almacenamiento local cifrado y mover la gestión a la web, guardar campos "privados" en la nube contradiría el principio de minimización de datos sensibles (Ley 25.326).
**Migration**: Reemplazado por `Minimización de datos en la ficha`: los campos opcionales vacíos no se guardan ni se muestran.

### Requirement: Almacenamiento seguro en el dispositivo
**Reason**: Se retira la app móvil nativa (`apps/mobile`) y la gestión de la ficha pasa a la PWA web autenticada con Google Login y almacenamiento protegido por RLS en Supabase.
**Migration**: El titular accede y edita su ficha desde `/mi-ficha` en cualquier navegador autenticándose con Google.

### Requirement: Foto opcional del perfil
**Reason**: Refería a permisos nativos de cámara/galería de Android en la app móvil retirada.
**Migration**: Reemplazado por `Foto opcional en la web`, usando el selector de archivos/cámara del navegador.

### Requirement: Foto sin metadatos y cifrada en el dispositivo
**Reason**: Refería al almacenamiento cifrado local offline en la app móvil retirada.
**Migration**: Reemplazado por `Foto sin metadatos EXIF`, que elimina EXIF/GPS en el navegador antes de subir al bucket privado del servidor.

### Requirement: Foto privada por defecto
**Reason**: Con minimización pura en la web, la foto es opcional: si se sube es para mostrarla en emergencias y al quitarla se borra del servidor.
**Migration**: Quitar la foto en `/mi-ficha` elimina el archivo del bucket privado inmediatamente.

### Requirement: Consentimiento actualizado por la foto
**Reason**: Correspondía a la migración entre versiones locales de consentimiento en la app móvil nativa retirada.
**Migration**: El flujo web de activación solicita consentimiento informado unificado que incluye la foto y el email de Google.
