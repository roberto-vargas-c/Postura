// Postura service worker: keeps the app usable offline.
// The pose model, wasm and libraries are large and never change for a given path, so they are served from the cache first.
// Everything else goes to the network first and falls back to the cache.
const CACHE = 'postura-v3';
// The app shell is cached at install, so the app opens offline even on the first visit after install.
const SHELL = ['./', 'index.html', 'app.js', 'metrics.js', 'example.js', 'metrics3d.js', 'report3d.js', 'scan3d.js',
  'scanvideo.js', 'mannequin.js', 'account.js', 'firebase-config.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/favicon.svg', 'icons/icon-192.png'];
const HEAVY = /\/(models|wasm|vendor)\//;
self.addEventListener('install', (e) => {
  self.skipWaiting();
  // Best effort: a missing file must not stop the worker installing.
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {})))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (HEAVY.test(new URL(req.url).pathname)) {
    e.respondWith(caches.open(CACHE).then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    }));
    return;
  }
  e.respondWith(fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  }).catch(async () => (await caches.match(req)) || (req.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});
