const C = 'uab-v40', F = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'sc-tasca.png', 'sc-agenda.png', 'sc-entregues.png', 'sc-proves.png', 'figtree-400.woff2', 'figtree-600.woff2'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(F))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C && x !== 'uab-priv').map(x => caches.delete(x))))); self.clients.claim(); });
// Només la pàgina de l'app; les dades sempre van a l'script
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.search) { e.respondWith(fetch(e.request).catch(() => caches.match('index.html'))); return; }   // adreces amb paràmetres (Comparteix, dreceres): no es desen
  // Només es desa una resposta correcta i pròpia. Amb mala cobertura, al cap de 2,5 s se serveix la còpia desada.
  const xarxa = fetch(e.request).then(r => { if (r && r.ok && r.type === 'basic') { const c = r.clone(); caches.open(C).then(x => x.put(e.request, c)); return r; } return caches.match(e.request).then(m => m || r); });
  const desada = caches.match(e.request).then(r => r || caches.match('index.html'));
  e.respondWith(Promise.race([xarxa, new Promise(ok => setTimeout(() => desada.then(r => r ? ok(r) : xarxa.then(ok, () => ok(r))), 2500))]).catch(() => desada));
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
