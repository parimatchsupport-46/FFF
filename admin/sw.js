const CACHE_NAME = 'shared-complaint-admin-v5';
const APP_SHELL = [
  './html/index.html',
  './css/style.css',
  './js/firebase-config.js',
  './js/firebase-init.js',
  './js/data-layer.js',
  './js/admin.js',
  './js/pwa.js',
  './js/pin-config.js',
  './mixed/manifest.webmanifest',
  './mixed/icons/icon-192.png',
  './mixed/icons/icon-512.png',
  './mixed/icons/icon-maskable-512.png',
  './mixed/icons/apple-touch-icon.png',
  './mixed/assets/crorebet-logo.png',
  './mixed/assets/startk-bet-logo.png',
  './mixed/assets/favicon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || url.pathname.endsWith('/sw.js')) return;

  // PIN changes must reach installed apps; never serve a stale PIN config.
  if (url.pathname.endsWith('/pin-config.js') || url.pathname.indexOf('/mixed/assets/') !== -1) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // Network-first for navigation so online updates reach the installed app.
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./html/index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('./html/index.html'))
    );
    return;
  }

  // Cache-first for the local app shell and icons.
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      });
    })
  );
});
