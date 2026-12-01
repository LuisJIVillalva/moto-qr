# visual-identity Specification

## Purpose
Define la identidad visual "oscuro deportivo" que comparten la app y la ficha web, sin resignar la legibilidad en una emergencia ni la calidad de impresión del sticker.

## Requirements

### Requirement: Tema oscuro deportivo en la app y la ficha web
La app y la ficha web SHALL usar un tema oscuro fijo con la misma paleta (fondo casi negro, superficies grafito, acento naranja, rojo de emergencia) y una tipografía condensada para títulos y datos vitales, independientemente del tema del sistema.

#### Scenario: Celular en tema claro
- **GIVEN** un celular configurado en tema claro
- **WHEN** el usuario abre la app o alguien abre la ficha web
- **THEN** ambas se muestran con el tema oscuro deportivo

### Requirement: Contraste accesible
Todo el texto y los controles de la app y la ficha web MUST cumplir el contraste mínimo de WCAG 2.1 AA sobre el tema oscuro.

#### Scenario: Auditoría de la ficha web
- **WHEN** se analiza la ficha web con una herramienta de accesibilidad (axe, WCAG 2.1 AA)
- **THEN** no se reportan violaciones de contraste

#### Scenario: Paleta de la app
- **WHEN** se verifican los pares de color de texto y fondo definidos en el tema de la app
- **THEN** todos tienen un contraste de al menos 4,5:1 (3:1 para texto grande)

### Requirement: Jerarquía visual de emergencia
En la ficha web y en la pantalla principal de la app, el grupo sanguíneo, las alergias y las condiciones críticas MUST destacarse visualmente por encima del resto de los datos, con el rojo de emergencia y tipografía grande.

#### Scenario: Ficha web en un celular
- **WHEN** alguien abre la ficha web en un celular
- **THEN** el grupo sanguíneo es visible sin hacer scroll y aparece antes que cualquier otro dato

### Requirement: Sticker imprimible claro
El sticker para imprimir MUST seguir siendo de fondo blanco y QR negro, independientemente del tema oscuro de la app.

#### Scenario: Exportar el sticker
- **WHEN** el usuario exporta el sticker para imprimir
- **THEN** la imagen tiene fondo blanco y el QR negro, y se decodifica correctamente
