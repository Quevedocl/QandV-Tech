const CACHE = 'qv-nfc-v2';
const FILES = ['./','index.html','app.js','nativo.js','manifest.webmanifest','../images/logo.jpg','../images/icon-192.png','../images/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('qv-nfc-') && k !== CACHE).map(k => caches.delete(k))))));
/* Primero la red (para recibir cambios); sin conexión, la copia guardada */
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request, { ignoreSearch:true })));
});
