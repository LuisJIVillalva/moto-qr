// Service Worker minimalista de MotoQR:
// - Precachea únicamente la pantalla /offline y los íconos estáticos.
// - NUNCA cachea fichas médicas (/e/*), gestión del titular (/mi-ficha),
//   panel de lotes (/admin, /api/*), callbacks OAuth (/auth/*) ni respuestas de Supabase.
const CACHE_NAME = 'motoqr-shell-v1';
const SHELL_ASSETS = ['/offline', '/icons/icon-192.png', '/icons/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Para navegaciones sin red, mostramos /offline sin guardar nunca contenido privado en caché.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cached = await caches.match('/offline');
        return cached ?? new Response('Sin conexión a internet', { status: 503 });
      }),
    );
    return;
  }

  // Solo servimos desde caché los assets estáticos explícitos del shell.
  if (SHELL_ASSETS.includes(url.pathname)) {
    event.respondWith(caches.match(request).then((cached) => cached ?? fetch(request)));
  }
});
