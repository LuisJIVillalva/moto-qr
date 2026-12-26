# Spec Delta

## Purpose

Reemplaza la generación libre de QRs desde la app por el ciclo de vida de stickers físicos pre-generados para venta en paquetes cerrados (`unclaimed -> active -> revoked`), con un único sticker activo por cuenta y opción de reemplazo.

## ADDED Requirements

### Requirement: Activación exclusiva de QRs pre-generados
El sistema MUST permitir activar únicamente identificadores de QR emitidos previamente por el backend en estado `unclaimed`. Cualquier intento de crear o publicar una ficha con un identificador arbitrario generado fuera de un lote MUST ser rechazado.

#### Scenario: Intento de publicar con un identificador no emitido
- **WHEN** un cliente autenticado intenta reclamar o publicar un `card_id` que no existe en estado `unclaimed`
- **THEN** el servidor rechaza la operación sin crear ninguna ficha

#### Scenario: Activación legítima de un QR del lote
- **GIVEN** un QR pre-generado en estado `unclaimed` entregado en un paquete cerrado
- **WHEN** el comprador lo escanea, inicia sesión con Google, acepta el consentimiento y guarda su ficha
- **THEN** el sistema asocia el QR a esa cuenta, guarda la ficha y lo pasa a estado `active`

### Requirement: Ciclo de vida del QR físico
Cada QR emitido MUST transitar únicamente por `unclaimed -> active -> revoked` (o `unclaimed -> revoked` por baja administrativa). Un QR en estado `active` MUST NOT poder ser reclamado por otra cuenta, y un QR `revoked` MUST NOT poder reactivarse.

#### Scenario: Otro usuario intenta activar un QR ya activo
- **GIVEN** un QR en estado `active` perteneciente a la cuenta A
- **WHEN** la cuenta B escanea o intenta reclamar ese `card_id`
- **THEN** `/e/<card_id>` muestra la ficha de emergencia pública y el backend rechaza cualquier intento de reclamo o escritura por parte de la cuenta B

#### Scenario: Escaneo de un QR físico sin conexión a internet
- **GIVEN** un sticker físico con el QR de `/e/<card_id>`
- **WHEN** alguien lo escanea sin conexión a internet
- **THEN** la cámara decodifica correctamente la URL completa del sticker
- **AND** el navegador informa la falta de conexión al intentar abrir la ficha remota, sin perder la validez del sticker al recuperar señal

### Requirement: Robustez del QR físico
El QR físico pre-generado MUST generarse con nivel alto de corrección de errores (nivel H) y margen blanco (quiet zone), de modo que siga siendo legible si el sticker se raya o daña parcialmente en el casco o la moto.

#### Scenario: Sticker parcialmente dañado
- **WHEN** se escanea un QR físico impreso con una parte rayada dentro del margen de corrección de errores nivel H
- **THEN** el lector obtiene la URL completa de la ficha

### Requirement: Un sticker activo por cuenta con reemplazo
Cada cuenta de Google MUST tener como máximo un QR en estado `active` a la vez. Si una cuenta que ya tiene un QR activo escanea un nuevo QR en estado `unclaimed`, el sistema SHALL ofrecerle reemplazar su sticker actual conservando sus datos médicos y foto, revocando permanentemente el sticker anterior.

#### Scenario: Reemplazo de sticker tras perder el casco
- **GIVEN** un titular autenticado con un QR activo A (con ficha y foto)
- **WHEN** escanea un QR `unclaimed` B y confirma "Reemplazar mi sticker actual"
- **THEN** el QR A pasa a estado `revoked` (su link muestra "ficha no disponible")
- **AND** el QR B pasa a estado `active` con la misma ficha médica y foto sin volver a cargarlas

#### Scenario: Titular cancela el reemplazo
- **GIVEN** un titular autenticado con un QR activo A
- **WHEN** escanea un QR `unclaimed` B y cancela el reemplazo
- **THEN** el QR A sigue activo y el QR B permanece en estado `unclaimed`

## REMOVED Requirements

### Requirement: Datos vitales impresos junto al QR
**Reason**: Los stickers se imprimen en lotes antes de venderse, por lo que no contienen datos médicos del comprador impresos de fábrica.
**Migration**: El sticker físico contiene únicamente el QR de `/e/<card_id>`.

### Requirement: Solo datos públicos en el QR y el sticker
**Reason**: El QR contiene exclusivamente el link opaco `/e/<card_id>` y no se genera texto médico impreso desde la app.
**Migration**: La exposición de datos se controla mediante `Minimización de datos en la ficha` en `emergency-profile`.

### Requirement: Tamaño y robustez del sticker
**Reason**: Incluía límites de recorte de texto vital impreso junto al QR, que ya no existe en stickers pre-generados.
**Migration**: La robustez de lectura del QR físico (corrección nivel H y quiet zone) pasa a `Robustez del QR físico`.

### Requirement: Revocar y regenerar el link
**Reason**: Con stickers físicos pagos no se genera un link nuevo arbitrario desde la app; la revocación ocurre al borrar todos los datos o al reemplazar por otro sticker pre-generado.
**Migration**: Reemplazado por `Un sticker activo por cuenta con reemplazo` y `Borrado total de datos`.

### Requirement: Sticker actualizado al cambiar la ficha
**Reason**: El sticker físico solo contiene la URL permanente; al editar la ficha en `/mi-ficha`, la URL muestra los cambios inmediatamente sin reimprimir nada.
**Migration**: No requiere acción del usuario ni aviso de reimpresión.

### Requirement: Exportar el sticker
**Reason**: La app ya no exporta stickers para impresión casera ni fondos de pantalla; los stickers se generan en lotes desde el panel `/admin` (`qr-batches`).
**Migration**: La generación y descarga de archivos listos para imprenta pasa a la capability `qr-batches`.

### Requirement: La foto no se imprime
**Reason**: No existe exportación de sticker ni fondo de pantalla desde la app; los QRs pre-generados solo contienen la URL opaca.
**Migration**: La foto solo se sirve en la ficha web pública `/e/<card_id>/foto`.
