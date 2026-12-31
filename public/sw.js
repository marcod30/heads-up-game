// Service worker mínimo: guarda en caché todo lo que se pide (mismo origen)
// para que el juego funcione sin conexión tras la primera visita.
const CACHE = 'adivina-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './index.html'])));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  // Dice cuál es la última versión publicada: guardada no sirve de nada.
  if (url.pathname.endsWith('/version.json')) return;

  // Red primero (para recibir actualizaciones); caché si no hay conexión.
  event.respondWith(
    // La página siempre se comprueba con el servidor: si no, el navegador puede dar una de hace 10 minutos.
    (req.mode === 'navigate' ? fetch(req.url, { cache: 'no-cache' }) : fetch(req))
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html'))),
  );
});
