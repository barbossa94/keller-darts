// Service worker: precaches the whole app, so after the first load it runs fully offline.
const VERSION = 'kd-v10';
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'icons/icon.svg',
  'icons/logo.svg',
  'icons/icon-maskable.png',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'js/app.js',
  'js/db.js',
  'js/camera.js',
  'js/x01.js',
  'js/stats.js',
  'js/fx.js',
  'js/i18n.js',
  'js/ui/common.js',
  'js/ui/home.js',
  'js/ui/players.js',
  'js/ui/profile.js',
  'js/ui/setup.js',
  'js/ui/play.js',
  'js/ui/board.js',
  'js/ui/settings.js',
];

// A new release is noticed when this file changes (raise VERSION). The browser then installs
// the new version in the background: every file is downloaded fresh (cache: 'reload', no time
// limit, so weak basement Wi-Fi only makes it slower, never half old). Once all files are in,
// the new version takes over and the app reloads itself once (see js/app.js).
self.addEventListener('install', (e) => {
  // Each file on its own: one file failing on weak Wi-Fi must not stop the install
  // (it is fetched again the first time the app asks for it).
  e.waitUntil(
    caches.open(VERSION)
      .then((c) => Promise.all(FILES.map((f) =>
        fetch(new Request(f, { cache: 'reload' })).then((r) => (r.ok ? c.put(f, r) : null)).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Every file comes from this version's own complete copy: instant, works offline, and old
// and new files are never mixed. Anything not in the copy goes to the network.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(VERSION).then((c) => c.match(e.request, { ignoreSearch: true })).then((hit) => {
      if (hit) return hit;
      return fetch(e.request).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
        return res;
      }).catch(() => (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()));
    })
  );
});
