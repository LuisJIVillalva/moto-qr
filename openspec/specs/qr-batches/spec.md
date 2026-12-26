# qr-batches Specification

## Purpose

Permite delegar la generación de lotes de códigos QR opacos en estado `unclaimed` mediante un panel `/admin` protegido por Google Login y una lista privada de operadores autorizados, descargando archivos listos para imprenta sin exponer claves privilegiadas ni datos médicos.

## Requirements

### Requirement: Control de acceso del panel de lotes
El sistema MUST proteger `/admin` y sus endpoints (`/api/admin/*`) exigiendo autenticación con Google y verificando en el servidor que el correo electrónico autenticado pertenezca a la lista privada de administradores autorizados (`private.admin_users`). Cualquier usuario no autenticado o no autorizado MUST ser rechazado sin revelar lotes ni controles de generación.

#### Scenario: Operador autorizado accede al panel
- **GIVEN** una cuenta de Google cuyo email está registrado en la lista privada de administradores
- **WHEN** inicia sesión y abre `/admin`
- **THEN** accede al formulario de generación de lotes y al listado de lotes existentes

#### Scenario: Usuario común intenta entrar a `/admin` o llamar a la API
- **GIVEN** un comprador autenticado con Google que no está en la lista de administradores
- **WHEN** abre `/admin` o envía `POST /api/admin/batches`
- **THEN** el servidor rechaza el acceso con HTTP 403 y no crea ningún lote ni devuelve información de lotes existentes

#### Scenario: Revocación inmediata de un operador delegado
- **GIVEN** un operador cuyo email fue eliminado de la lista privada de administradores
- **WHEN** intenta generar un lote o consultar `/admin`
- **THEN** el servidor le niega el acceso de inmediato con HTTP 403

### Requirement: Generación delegada de lotes de QRs
El panel `/admin` SHALL permitir a un operador autorizado crear un lote indicando un nombre de lote único (`batch`) y una cantidad (entre 1 y 200). El servidor MUST generar identificadores criptográficamente aleatorios de 128 bits en base62 e insertarlos atómicamente en `public_cards` en estado `unclaimed` usando credenciales privilegiadas solo del lado del servidor.

#### Scenario: Generar un lote válido de 50 QRs
- **WHEN** un operador autorizado envía nombre de lote `lote-01` y cantidad `50` desde `/admin`
- **THEN** el servidor inserta exactamente 50 filas en `public_cards` con `status = 'unclaimed'`, `batch = 'lote-01'`, `owner = null` y `payload = null`
- **AND** devuelve los 50 identificadores para descargar el paquete de imprenta

#### Scenario: Parámetros inválidos o lote duplicado
- **WHEN** un operador envía cantidad 0, mayor a 200, un nombre de lote con caracteres inválidos o un nombre de lote que ya existe
- **THEN** el servidor rechaza la solicitud con HTTP 400 o 409 sin insertar ninguna fila

#### Scenario: Usuario común intenta insertar directamente un QR sin activar
- **WHEN** un cliente autenticado con JWT normal intenta insertar una fila en `public_cards` directamente
- **THEN** las políticas RLS de Supabase rechazan la operación

### Requirement: Descarga de archivos listos para imprenta
Tras confirmar la inserción del lote en el servidor, el panel `/admin` SHALL empaquetar y descargar un archivo `<batch>.zip` que contenga, por cada QR del lote: un archivo `.svg` vectorial, un archivo `.png` de alta resolución (corrección de errores nivel H, fondo blanco, módulos negros y quiet zone) y un `manifest.csv` con `card_id`, `batch` y la URL completa `${BASE_URL}/e/${card_id}`. También SHALL permitir re-descargar el `.zip` de un lote ya creado.

#### Scenario: Descarga del paquete `.zip` tras crear un lote
- **WHEN** finaliza la creación de un lote de N códigos en `/admin`
- **THEN** se descarga `<batch>.zip` conteniendo N archivos `.svg`, N archivos `.png` y `manifest.csv` con N filas
- **AND** al decodificar un PNG del paquete se obtiene exactamente `${BASE_URL}/e/${card_id}`

#### Scenario: Impresión y verificación sin conexión
- **GIVEN** un archivo `<batch>.zip` ya descargado y descomprimido en la computadora de la imprenta
- **WHEN** el operador o la imprenta abren los archivos SVG/PNG y el CSV sin conexión a internet
- **THEN** todos los archivos son autocontenidos y legibles para impresión y verificación del link codificado

#### Scenario: Error del servidor al crear el lote
- **WHEN** falla la inserción en Supabase durante `POST /api/admin/batches`
- **THEN** el panel muestra el error y no descarga ningún `.zip` ni genera QRs que no existan en la base de datos

### Requirement: Visibilidad de lotes sin datos médicos
El panel `/admin` SHALL mostrar un listado de lotes existentes con fecha de creación y contadores agregados (`total`, `unclaimed`, `active`, `revoked`), y MUST NOT exponer nunca datos médicos, fotos ni correos electrónicos de los titulares.

#### Scenario: Operador revisa el estado de los lotes emitidos
- **GIVEN** un lote con 30 QRs sin activar y 20 QRs activos con datos médicos cargados
- **WHEN** un operador autorizado abre `/admin`
- **THEN** ve los contadores (`50 total`, `30 sin activar`, `20 activos`, `0 revocados`) y el botón para re-descargar el `.zip`
- **AND** ninguna respuesta de `/api/admin/*` incluye payloads médicos, fotos ni emails de compradores
