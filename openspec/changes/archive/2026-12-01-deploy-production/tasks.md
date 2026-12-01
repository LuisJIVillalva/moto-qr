# Tasks

Las tareas marcadas **(vos)** requieren la cuenta o una acción del usuario: crear cuentas, iniciar sesión o aprobar permisos no se hace en su nombre.

## 1. Preparar el repo para producción

- [x] 1.1 Separar la config de auth de producción: `config.jsonc` (con el límite de 300 usuarios anónimos por hora) queda solo para local y CI y **no** se empuja a producción con `config push`; en producción la auth se configura en el panel (login anónimo activado, límite por defecto). Verificado: documentado en el README y se comprueba en 2.3
- [x] 1.2 Agregar `apps/web/vercel.json` (región `gru1`; Vercel detecta solo el monorepo pnpm); verificar con el primer despliegue (3.2) que el build termina y las funciones corren en `gru1`. Verificado: tras el merge, `x-vercel-id: gru1::gru1` (antes del merge corría en `iad1`)
- [x] 1.3 Agregar `apps/mobile/eas.json` con el perfil `production` (APK, variables `EXPO_PUBLIC_*` de producción); verificar con `eas config --profile production`. Verificado: APK, `autoIncrement` y las tres variables de producción
- [x] 1.4 Agregar `.github/workflows/keep-alive.yml` (cron diario que pide la Edge Function y la ficha web, y falla si alguna no responde); verificar corriéndolo a mano contra el entorno local
- [x] 1.5 Documentar en el README el despliegue de cada parte, las variables y secretos, el keep-alive (y que GitHub lo desactiva tras 60 días sin actividad) y el supuesto de uso no comercial de Vercel Hobby; verificar que los comandos documentados coinciden con los usados

## 2. Backend en Supabase

- [x] 2.1 **(vos)** Crear la cuenta de Supabase (si no existe) y un proyecto en la región São Paulo; iniciar sesión en la CLI (`supabase login`, el token queda en la máquina y no pasa por el asistente) y pasarme el *project ref*
- [x] 2.2 Vincular el proyecto (`supabase link`) y aplicar las migraciones (`supabase db push`); verificar que existen `public_cards`, las funciones SQL, el bucket `card-photos` y sus políticas
- [x] 2.3 Activar el login anónimo en el proyecto y generar `CARD_PROXY_SECRET`; desplegar la función (`supabase functions deploy card`) con el secreto; verificar que `GET <FUNCTIONS_URL>/card/<id-inexistente>` responde el 404 genérico
- [x] 2.4 Prueba de humo contra producción con un usuario anónimo (login, subir foto, publicar, leer ficha y foto por la Edge Function sin exponer el dueño, borrar todo); verificar que pasa y que no quedan filas ni fotos. No se corre la suite de integración completa: crea decenas de usuarios anónimos y superaría el límite por IP de producción

## 3. Ficha web en Vercel

- [x] 3.1 **(vos)** Iniciar sesión en Vercel e importar el repo (raíz `apps/web`); elegir el nombre del proyecto, que define la URL de los QR. Quedó `https://moto-qr-phi.vercel.app` (`moto-qr.vercel.app` es de otra persona)
- [x] 3.2 Configurar `CARD_API_URL` y `CARD_PROXY_SECRET` en Vercel y desplegar `main`; verificar que `/e/<id-inexistente>` responde la página genérica 404 con `noindex`
- [x] 3.3 Verificar rendimiento y privacidad en producción: datos vitales en < 2 s con 3G simulado y cabeceras `no-store`/`noindex`. Verificado con Playwright (Chromium móvil) contra producción y una ficha de prueba borrada al final: grupo sanguíneo y alergias visibles en ~0,5 s con 3G rápido y ~0,6 s con 3G lento; sin red simulada, 200–300 ms; `no-store`, `noindex` y sin el id del dueño. No se corrió la suite E2E: usa una API falsa local

## 4. Mantener viva la base

- [x] 4.1 Configurar en GitHub las variables del keep-alive (URL de funciones y de la web) y correr el workflow a mano; verificar que termina en verde y que una URL rota lo hace fallar. Verificado: la corrida manual terminó en verde; una URL rota también respondía 404 (de Vercel o Supabase) y pasaba, así que el script ahora exige además `X-Robots-Tag: noindex`, que solo trae el 404 de MotoQR; con eso una URL rota falla

## 5. App Android

- [x] 5.1 **(vos)** Crear la cuenta de Expo (si no existe) e iniciar sesión en la CLI de EAS; vincular el proyecto (`eas init`, que agrega el `projectId` a `app.json`). Proyecto `@luisji/moto-qr`. De lo que escribió `eas init` se conservó solo `projectId` y `owner`: también volcaba la config resuelta, con el permiso `RECORD_AUDIO` que pide `expo-image-picker` para video; MotoQR no graba audio, así que el plugin queda con `microphonePermission: false`
- [x] 5.2 Generar el APK de producción (`eas build --platform android --profile production`); verificar que el build termina y que la clave de firma queda guardada en EAS. Verificado: versionCode 2, keystore generado y guardado por EAS; el APK apunta a producción (sin `localhost`) y no pide `RECORD_AUDIO`
- [x] 5.3 Instalar el APK en el celular y probar el flujo completo contra producción: cargar la ficha, publicar, escanear el QR con otro celular **sin la app y con datos móviles** (fuera del Wi-Fi) y abrir la ficha; foto pública y privada; borrado total. Verificado por el usuario el 2026-12-01 en el Samsung A13 con el APK de producción

## Workflow follow-up

- Archivar el cambio con `openspec archive deploy-production` cuando la verificación en producción esté completa.
- Publicar una política de privacidad (Ley 25.326) antes de abrir el uso al público.
- Evaluar CAPTCHA (Turnstile) para el login anónimo si aparece abuso.
- Si MotoQR pasa a uso comercial: migrar la web a Vercel Pro o a Cloudflare Workers.
