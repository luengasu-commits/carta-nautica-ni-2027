// Guarda lo básico de la web para que abra rápido y sin conexión. Los datos de cupos siempre se piden en línea.
const VERSION = 'ni2027-v10';
const BASICO = ['./', 'index.html', 'estilos.css', 'app.js', 'data.js', 'geo.js', 'manifest.webmanifest', 'icono.svg', 'icon-192.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(BASICO)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { const copia = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copia)); return r; }).catch(() => caches.match(e.request)));
});
