# Issuer Wallet

PWA en React + TypeScript para guardar, verificar y compartir credenciales firmadas (JWS) desde el navegador. Todo el manejo de credenciales ocurre localmente y se integra con un backend emisor para reclamos y verificaciones.

## Caracteristicas

- Importa credenciales pegando el JWS completo o reclamando un token (`/claim?token=...`) emitido por el issuer.
- Vista de detalle con claims, estado, fechas y QR listo para ser mostrado a terceros.
- Verificacion online inmediata y reintentos en segundo plano con cola en IndexedDB + Background Sync (`issuer-wallet-sync`).
- Proteccion por PIN con bloqueo por inactividad y lockout tras intentos fallidos.
- Backups cifrados AES-GCM (PBKDF2 100k iteraciones) descargables e importables localmente.
- PWA instalable con `vite-plugin-pwa` e injectManifest (`src/sw.ts`).

## Requisitos

- Node.js 20+ y npm.
- Backend issuer accesible. Por defecto Vite proxia `/api` a `http://localhost:8080`; se puede sobreescribir con `VITE_API_BASE_URL`.

## Puesta en marcha

```bash
npm install
# opcional: ajustar el backend
echo "VITE_API_BASE_URL=https://issuer.example.com" > .env
npm run dev
```

Scripts utiles:

- `npm run dev` inicia el servidor de desarrollo.
- `npm run build` genera la build estatica y el service worker injectado.
- `npm run preview` sirve la build (ideal para probar PWA/offline y Background Sync).
- `npm run lint` ejecuta ESLint.

## Flujo de uso

1. Al abrir la app se solicita configurar un PIN (hash SHA-256 guardado en `localStorage`; bloqueo por inactividad en 5 min y lockout 30s tras 5 intentos fallidos).
2. Agregar credenciales:
   - `Agregar credencial`: pegar JWS (se decodifica localmente; se guarda en `localStorage`).
   - `Reclamar credencial`: abrir `/claim?token=...` para obtener el JWS desde el issuer (`GET /api/claim/:token`), revisarlo y guardarlo.
3. Detalle: ver claims, estado, expiracion, QR (`jws`), y lanzar verificacion online (`POST /api/verify { jws }`). Se encola la credencial para reintentos y sincronizaciones.
4. Configuracion: cambiar PIN, descargar backup cifrado (`.wallet`) o restaurar uno (lo descifra y reescribe las credenciales locales).

## PWA y verificacion en background

- El service worker `src/sw.ts` precachea assets y atiende el evento `sync` para consumir la cola de verificaciones (`src/storage/verificationQueue.ts`).
- El hook `usePeriodicVerificationScheduler` en `src/verification/scheduler.tsx` programa verificaciones recurrentes y registra Background Sync cuando esta disponible.
- Ejecuta `npm run preview` despues de `npm run build` para probar en condiciones PWA (service worker activo).

## Notas de almacenamiento y seguridad

- Credenciales y PIN hash viven en `localStorage`. La cola de verificacion se almacena en IndexedDB (`issuer-wallet/verification-jobs`).
- Los backups incluyen todas las credenciales y metadatos; la contraseña nunca se envia a ningun servidor (cifrado local en el navegador).
