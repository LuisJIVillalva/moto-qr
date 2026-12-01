# Design

## Context

Ver `proposal.md`. Hoy:
- La ficha web (`apps/web`, Next.js 16, Vercel `gru1`) tiene `/e/[id]` y `/e/[id]/foto`. El pie de la ficha muestra la fecha y un aviso médico. `proxy.ts` agrega `noindex` y `no-store` a las fichas.
- La app (`apps/mobile`) muestra el consentimiento en `src/app/consent.tsx`, con textos en `src/i18n/es.ts`. Guarda la versión aceptada (`CONSENT_VERSION = 2`) y vuelve a pedir el consentimiento si cambia.
- La URL base de la web llega a la app con `EXPO_PUBLIC_CARD_BASE_URL`, que es `https://moto-qr-phi.vercel.app` en producción.

## Goals / Non-Goals

**Goals:**
- Una sola fuente del texto de la política, en la web; la app solo enlaza.
- Que la página sea estática, rápida y sin datos del visitante.

**Non-Goals:**
- Mostrar la política dentro de la app sin conexión. El aviso de consentimiento ya resume lo esencial y está en la app.
- Versionado histórico de la política: alcanza con la fecha de última actualización.

## Decisions

### 1. Política como página estática de la web, no dentro de la app
La política vive en `/privacidad`, prerenderizada en el build. Así la pueden leer el titular y quien escanea, y se corrige sin publicar un APK nuevo.
- Alternativa descartada: texto embebido en la app. Duplica el contenido y exige un build de EAS por cada corrección.

### 2. Contenido en un módulo de datos tipado
Las secciones van en un módulo de `apps/web/src/lib`, y la página las renderiza. Así los tests verifican que estén las secciones exigidas por la spec, y los datos del responsable quedan en un solo lugar (`PRIVACY_CONTROLLER`). Si esos datos faltan, o si `PRIVACY_REVIEWED` es `false`, la página muestra el aviso de borrador.
- Alternativa: MDX. Agrega una dependencia y configuración de build para una sola página.

### 3. Indexable, a diferencia de las fichas
Las fichas son `noindex`. La política no tiene datos personales y conviene que se encuentre, así que no lleva `noindex`. Sí lleva `Cache-Control` público con revalidación.

### 4. Volver a pedir el consentimiento (versión 3)
El consentimiento informado tiene que referir a la política. Subir `CONSENT_VERSION` a 3 hace que quien ya aceptó lo vea una vez más, ahora con el enlace. La ficha guardada no se toca: el flujo actual ya conserva los datos al pedir de nuevo el consentimiento, y se verifica con un test.

### 5. Enlace con `Linking.openURL`
La app abre `${EXPO_PUBLIC_CARD_BASE_URL}/privacidad` en el navegador del sistema. Si la variable falta (desarrollo sin `.env`), el enlace no se muestra, igual que el botón "Ver mi ficha web".

## Risks / Trade-offs

- [El texto no tiene revisión legal] → aviso visible de borrador hasta que el usuario confirme la revisión (`PRIVACY_REVIEWED`); la revisión queda como tarea del usuario.
- [Los datos del responsable son personales] → solo los carga el usuario, y la política puede usar un email de contacto específico del proyecto en lugar del personal.
- [El nuevo pedido de consentimiento puede molestar] → pasa una sola vez y sin perder datos.
- [La app necesita un APK nuevo para mostrar el enlace] → la web se publica primero; el enlace de la app llega con el próximo build de EAS.

## Migration Plan

1. Mergear: Vercel publica `/privacidad` y el enlace en las fichas.
2. Generar un APK nuevo con EAS e instalarlo: el consentimiento v3 aparece una vez.
3. Rollback: revertir el merge (la web vuelve atrás sola); la app anterior sigue funcionando sin el enlace.

## Open Questions

- Datos del responsable para la sección de contacto: nombre (o "MotoQR — proyecto personal de …"), email de contacto y ciudad. Los completa el usuario al implementar; mientras tanto, la página se publica como borrador. No cambia la spec ni las tareas.
