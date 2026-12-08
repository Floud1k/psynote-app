const CACHE = 'psy-v11';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './fonts/fonts.css', './fonts/GolosText-cyrillic.woff2', './fonts/GolosText-latin.woff2', './fonts/Comfortaa-cyrillic.woff2', './fonts/Comfortaa-latin.woff2', /*TERAPII*/ './terapii/index.html', './terapii/styles.css', './terapii/app.js', './terapii/search.js', './terapii/store.js', './terapii/icon.svg', './terapii/data-approaches.js', './terapii/data-art.js', './terapii/data-kids.js', './terapii/data-modalities.js', './terapii/data-topics.js', './terapii/data.js' /*/TERAPII*/];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {}); return r; })
      .catch(() => caches.match(e.request).then((m) => m || caches.match('./index.html')))
  );
});
