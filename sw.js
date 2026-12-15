const C = 'uab-v38', F = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'sc-tasca.png', 'sc-agenda.png', 'sc-entregues.png', 'sc-proves.png', 'figtree-400.woff2', 'figtree-600.woff2'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(F))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C && x !== 'uab-priv').map(x => caches.delete(x))))); self.clients.claim(); });
// Només la pàgina de l'app; les dades sempre van a l'script
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(C).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});

// F4: en segon pla, l'Android demana dades noves de tant en tant
self.addEventListener('periodicsync', e => {
  if (e.tag !== 'uab-dades') return;
  e.waitUntil(caches.open('uab-priv').then(c => c.match('cfg').then(r => r ? r.json() : null).then(cfg => {
    if (!cfg) return;
    return fetch(cfg.u, { method: 'POST', body: JSON.stringify({ k: cfg.k, f: 'dades' }), credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then(r => r.text()).then(t => { JSON.parse(t); return c.put('dades', new Response(t, { headers: { 'Content-Type': 'application/json' } })); });
  })).catch(() => {}));
});
