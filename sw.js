const SKAL = 'fack-skal-v23';
const FILER = [
  './',
  './index.html',
  './app.css?v=23',
  './app.js?v=23',
  './torch-auto.js?v=23',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-180.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SKAL).then((cache) => cache.addAll(FILER)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((namn) => Promise.all(namn.filter((n) => n !== SKAL).map((n) => caches.delete(n)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  const live = event.request.method !== 'GET'
    || url.hostname.endsWith('script.google.com')
    || url.hostname.endsWith('googleusercontent.com')
    || url.pathname.endsWith('/config.js');
  if (live) {
    event.respondWith(fetch(event.request).catch(() => caches.match(event.request)));
    return;
  }
  event.respondWith(
    caches.match(event.request).then((traff) => traff || fetch(event.request).then((svar) => {
      const kopia = svar.clone();
      if (svar.ok && url.origin === self.location.origin) {
        caches.open(SKAL).then((cache) => cache.put(event.request, kopia));
      }
      return svar;
    })),
  );
});
