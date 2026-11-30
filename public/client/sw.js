/* Keeps the app shell available offline. Data always comes from the network. */
const V = 'hz-v3', SHELL = ['/', '/app.css', '/app.js', '/shared/api.js', '/shared/crop.js', '/shared/extra.css', '/shared/pro.css', '/assets/L.webp', '/assets/W.webp', '/assets/p1.jpg'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api') || u.pathname.startsWith('/admin')) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok && !u.pathname.startsWith('/uploads')) { const c = r.clone(); caches.open(V).then((x) => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request).then((r) => r || caches.match('/'))));
});
