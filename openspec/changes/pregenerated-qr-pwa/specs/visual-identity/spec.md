# Spec Delta

## Purpose

Aplica la identidad visual "oscuro deportivo" de forma unificada a toda la PWA web (ficha pública, activación, gestión de ficha y privacidad) y define el contraste de los QRs pre-generados para imprenta.

## ADDED Requirements

### Requirement: QR de lote imprimible claro
Los archivos QR descargados desde el panel `/admin` para imprenta MUST ser de módulos negros sobre fondo blanco con margen blanco (quiet zone), independientemente del tema oscuro de la PWA.

#### Scenario: Generar lote de QRs para imprenta
- **WHEN** un operador autorizado genera o re-descarga un lote desde `/admin`
- **THEN** cada SVG y PNG incluido en el `.zip` tiene fondo blanco y módulos negros de alto contraste, y se decodifica correctamente

## MODIFIED Requirements

### Requirement: Tema oscuro deportivo en la app y la ficha web
Toda la PWA web (`apps/web`: ficha de emergencia, activación de QR, `/mi-ficha` y `/privacidad`) SHALL usar un tema oscuro fijo con la misma paleta (fondo casi negro, superficies grafito, acento naranja, rojo de emergencia) y tipografía condensada para títulos y datos vitales, independientemente del tema del sistema.

#### Scenario: Celular en tema claro
- **GIVEN** un celular configurado en tema claro
- **WHEN** alguien abre la ficha de emergencia o el titular abre `/mi-ficha` en la PWA
- **THEN** todas las vistas se muestran con el tema oscuro deportivo

### Requirement: Contraste accesible
Todo el texto y los controles de la PWA web (ficha pública, activación y formulario de edición) MUST cumplir el contraste mínimo de WCAG 2.1 AA sobre el tema oscuro.

#### Scenario: Auditoría de la ficha web
- **WHEN** se analizan las vistas principales de la PWA (`/e/[id]`, activación y `/mi-ficha`) con una herramienta de accesibilidad (axe, WCAG 2.1 AA)
- **THEN** no se reportan violaciones de contraste

#### Scenario: Paleta de la app
- **WHEN** se verifican los pares de color de texto y fondo definidos en la paleta compartida (`@moto-qr/shared`)
- **THEN** todos tienen un contraste de al menos 4,5:1 (3:1 para texto grande)

### Requirement: Jerarquía visual de emergencia
En la ficha pública (`/e/[id]`) y en la vista resumen de `/mi-ficha`, el grupo sanguíneo, las alergias y las condiciones críticas MUST destacarse visualmente por encima del resto de los datos, con el rojo de emergencia y tipografía grande.

#### Scenario: Ficha web en un celular
- **WHEN** alguien abre la ficha pública en un celular
- **THEN** el grupo sanguíneo es visible sin hacer scroll y aparece antes que cualquier otro dato

## REMOVED Requirements

### Requirement: Sticker imprimible claro
**Reason**: Refería a la acción "Exportar el sticker" desde la app móvil retirada.
**Migration**: Reemplazado por `QR de lote imprimible claro` para los archivos SVG/PNG descargados desde el panel `/admin`.
