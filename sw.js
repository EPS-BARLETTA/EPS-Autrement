const CACHE = 'eps-autrement-15';
const FILES = ['./', 'index.html', 'eleve.html', 'eleve.webmanifest', 'style.css', 'app.js', 'tournoi.js', 'missions.js', 'carnet-bridge.js', 'cycle-qr.js', 'jsQR.js', 'manifest.webmanifest', 'icone-180.png', 'icone-192.png', 'icone-512.png', 'fonts/barlow-latin-500-normal.woff2', 'fonts/barlow-latin-600-normal.woff2', 'fonts/barlow-latin-700-normal.woff2', 'fonts/barlow-condensed-latin-700-normal.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('eps-autrement-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
// Réseau d'abord pour avoir la dernière version, cache au bout de 4 secondes ou hors ligne.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), saved = await cache.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' ? await cache.match('index.html') : null);
    const net = fetch(e.request).then(r => { if (r.ok) cache.put(e.request.url.split('?')[0], r.clone()); return r; });
    if (!saved) return net;
    return Promise.race([net.catch(() => saved), new Promise(r => setTimeout(r, 4000, saved))]);
  })());
});
