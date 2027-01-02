const SKAL = 'fack-skal-v30';
const FILER = [
  './',
  './index.html',
  './app.css?v=30',
  './app.js?v=30',
  './torch-auto.js?v=30',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-180.png',
  './vendor/zxing/zxing_reader.wasm',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SKAL).then((cache) => cache.addAll(FILER)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((namn) => Promise.all(namn.filter((n) => n !== SKAL).map((n) => caches.delete(n)))).then(() => self.clients.claim()),
  );
});

function arLive(event, url) {
  return event.request.method !== 'GET'
    || url.hostname.endsWith('script.google.com')
    || url.hostname.endsWith('googleusercontent.com')
    || url.pathname.endsWith('/config.js');
}

function arNavigering(event, url) {
  return event.request.mode === 'navigate'
    || url.pathname.endsWith('/index.html')
    || url.pathname === '/'
    || url.pathname.endsWith('/');
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (arLive(event, url)) {
    event.respondWith(fetch(event.request).catch(() => caches.match(event.request)));
    return;
  }
  if (arNavigering(event, url)) {
    event.respondWith(
      fetch(event.request).then((svar) => {
        const kopia = svar.clone();
        if (svar.ok && url.origin === self.location.origin) {
          caches.open(SKAL).then((cache) => {
            cache.put(event.request, kopia);
            cache.put('./index.html', svar.clone());
          });
        }
        return svar;
      }).catch(() => caches.match(event.request).then((traff) => traff || caches.match('./index.html') || caches.match('./'))),
    );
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
