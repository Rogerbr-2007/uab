const C = 'uab-v69', F = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'badge-96.png', 'av-correu.png', 'av-ent.png', 'av-proves.png', 'av-aula.png', 'av-resum.png', 'bd-correu.png', 'bd-ent.png', 'bd-proves.png', 'bd-aula.png', 'bd-resum.png', 'sc-tasca.png', 'sc-agenda.png', 'sc-entregues.png', 'sc-proves.png', 'figtree-400.woff2', 'figtree-600.woff2'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(F))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C && x !== 'uab-priv').map(x => caches.delete(x))))); self.clients.claim(); });
// Només la pàgina de l'app; les dades sempre van a l'script
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (/\/(versio\.json|script\.txt)$/.test(u.pathname)) return;   // la versió de l'script, sempre de la xarxa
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

// ---- Avisos de l'app. El servei d'avisos només desperta l'aparell: aquí es demana el text a l'script, amb la clau de l'app, i s'ensenya.
// Tot toc ha d'ensenyar alguna cosa: si l'script no respon a temps, un text general sense cap dada.
const PRIV = () => caches.open('uab-priv'), llegeix = n => PRIV().then(c => c.match(n)).then(r => r ? r.json() : null).catch(() => null);
const desa = (n, v) => PRIV().then(c => c.put(n, new Response(JSON.stringify(v)))).catch(() => {});
function crida(cfg, f, a, ms) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
  return fetch(cfg.u, { method: 'POST', body: JSON.stringify({ k: cfg.k, f: f, a: a }), credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', signal: ctl.signal }).then(r => r.json()).finally(() => clearTimeout(t));
}
// La icona: un cercle del color de l'assignatura amb la sigla. Es dibuixa aquí (l'app en deixa els colors a «cols»): cap fitxer ni cap petició. Si no es pot, la de l'app
const ICO = {};
// 5.8: cada tipus d'avís té el seu dibuix. A la barra de dalt (badge), sempre; al cercle gran, quan no és de cap assignatura
const TIP = { correu: 1, ent: 1, proves: 1, aula: 1, resum: 1 }, tip = g => TIP[g] ? g : g === 'fet' ? 'ent' : '';
async function icona(sg, g) {
  const buida = tip(g) ? 'av-' + tip(g) + '.png' : 'icon-192.png'; sg = String(sg || '').replace(/[^0-9A-Za-zÀ-ÿ]/g, '').slice(0, 6); if (!sg || typeof OffscreenCanvas === 'undefined') return buida;
  try {
    const c = (await llegeix('cols') || {})[sg.toUpperCase()], col = /^#[0-9a-f]{6}$/i.test(c) ? c : '#0b7a4b', k = sg + col; if (ICO[k]) return ICO[k];
    const v = new OffscreenCanvas(192, 192), x = v.getContext('2d'); x.fillStyle = col; x.beginPath(); x.arc(96, 96, 96, 0, 7); x.fill();
    let m = 84; const f = () => { x.font = '700 ' + m + 'px Roboto, "Helvetica Neue", Arial, sans-serif'; }; f(); while (m > 30 && x.measureText(sg).width > 148) { m -= 2; f(); }
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText(sg, 96, 96 + m * .36);
    const b = new Uint8Array(await (await v.convertToBlob({ type: 'image/png' })).arrayBuffer()); let t = ''; b.forEach(n => { t += String.fromCharCode(n); }); return ICO[k] = 'data:image/png;base64,' + btoa(t);
  } catch (e) { return 'icon-192.png'; }
}
// 6.3: les imatges d'un avís surten de la còpia del mòbil. Si s'haguessin de baixar i no hi ha cobertura, l'Android hi posa el logo del Chrome
const IMG = {};
async function imatge(n) {
  if (!/^[a-z0-9-]+\.png$/.test(n)) return n; if (IMG[n]) return IMG[n];
  try { const r = await caches.match(n); if (!r || !r.ok) return n; const b = new Uint8Array(await r.arrayBuffer()); let t = ''; b.forEach(x => { t += String.fromCharCode(x); }); return IMG[n] = 'data:image/png;base64,' + btoa(t); } catch (e) { return n; }
}
const mostra = async (g, t, b, o) => self.registration.showNotification(t, Object.assign({ body: b, tag: g, renotify: true, icon: await imatge(await icona(o && o.data && o.data.s, (o && o.data && o.data.g) || g)), badge: await imatge(tip((o && o.data && o.data.g) || g) ? 'bd-' + tip((o && o.data && o.data.g) || g) + '.png' : 'badge-96.png'), lang: 'ca' }, o, { data: Object.assign({ g: g, t: Date.now(), v: '' }, o && o.data) }));
const finestres = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true });
const diu = m => finestres().then(l => l.forEach(w => w.postMessage(m)));
// Un pas nou d'una entrega o prova treu l'avís d'abans de la mateixa cosa, també si anava amb d'altres: les altres s'hi queden, sense tornar a sonar
async function treuVells(l) {
  for (const n of await self.registration.getNotifications()) {
    const d = n.data || {}; if (!Array.isArray(d.l)) continue; const ara = l.filter(x => x.g === d.g && x.tg && x.tg !== n.tag && Array.isArray(x.l)).flatMap(x => x.l.map(y => y.c)), q = d.l.filter(y => !y.c || !ara.includes(y.c));
    if (q.length === d.l.length) continue; if (!q.length) { n.close(); continue; }
    await mostra(n.tag, q.length === 1 ? q[0].t : q.length + (d.g === 'ent' ? ' entregues pendents' : ' proves properes'), q.length === 1 ? q[0].b : q.map(y => y.t + ' · ' + y.b.replace(/^Venç /, '')).join('\n'), { silent: true, renotify: false, data: Object.assign({}, d, { l: q }), actions: d.g === 'ent' && q.length === 1 && q[0].u ? ACC_ENT : [] });
  }
}
const ACC_ENT = [{ action: 'ent', title: 'Entregada' }];
async function toc() {
  let cfg = await llegeix('cfg'), r = null; const q = await llegeix('avq');
  if (cfg && cfg.u && cfg.k && cfg.d) try {
    r = await crida(cfg, 'avisos', [cfg.d, Number(q) || 0], 15000);
    if (r && r.error === 'clau') { const c2 = await llegeix('cfg'); if (c2 && c2.k !== cfg.k) { cfg = c2; r = await crida(cfg, 'avisos', [cfg.d, Number(q) || 0], 10000); } }   // la clau ha canviat des d'aquest mateix aparell
  } catch (e) {}
  if (r && r.error === 'clau') return mostra('clau', 'S\'ha generat una clau nova', 'Aquest aparell ha perdut l\'accés. Si no ho has fet tu, executa novaClau i després enllacApp a l\'script.', { requireInteraction: true });
  if (!r || !r.ok || !Array.isArray(r.ok.l)) return mostra('gen', 'UniPla', 'Hi ha elements pendents.');
  const l = r.ok.l.filter(x => x && typeof x.t === 'string' && typeof x.g === 'string');
  if (!l.length) {   // ja s'ha entregat o vist mentre el toc venia
    if ((await self.registration.getNotifications()).length) return;
    await mostra('res', 'UniPla', 'No hi ha cap element pendent.', { silent: true, renotify: false });
    await new Promise(ok => setTimeout(ok, 4000)); return self.registration.getNotifications({ tag: 'res' }).then(n => n.forEach(x => x.close()));
  }
  // Un script d'abans de la 5.0 encara els agrupa: aquí se separen, un per a cada cosa
  const un = l.flatMap(x => (x.g === 'ent' || x.g === 'proves') && Array.isArray(x.l) && x.l.length && x.l.every(y => y && y.t && y.b) && (x.l.length > 1 || !x.s) ? x.l.map(y => ({ g: x.g, tg: y.c ? x.g + ':' + y.c : x.tg, t: String(y.t), b: String(y.b).replace(/^Venç (.)/, (z, a) => a.toUpperCase()), v: x.v, l: [y] })) : [x]);
  un.forEach(x => { if (x.s === undefined && x.l && x.g !== 'aula') x.s = String(x.t).split(/ [·–-] /).length > 1 ? String(x.t).split(/ [·–-] /)[0] : ''; });
  for (const x of un) await mostra(typeof x.tg === 'string' && x.tg ? x.tg.slice(0, 80) : x.g, x.t.slice(0, 160), String(x.b || '').slice(0, 900), { data: { g: x.g, v: String(x.v || ''), s: String(x.s || ''), l: Array.isArray(x.l) ? x.l : null }, actions: x.g === 'ent' && x.l && x.l.length === 1 && x.l[0].u ? ACC_ENT : [] });
  await treuVells(un);
  (await self.registration.getNotifications({ tag: 'gen' })).forEach(n => n.close());
  await desa('avq', r.ok.q);
  await crida(cfg, 'avisosOk', [cfg.d, r.ok.q, r.ok.pr ? 1 : 0], 15000).then(o => { if (o && o.ok && r.ok.pr) return diu({ ap: 'prova' }); }).catch(() => {});
}
let CUA_T = Promise.resolve();   // si arriben dos tocs alhora, un darrere l'altre
self.addEventListener('push', e => { CUA_T = CUA_T.then(toc, toc); e.waitUntil(CUA_T); });

// «Entregada» des de l'avís: fa el mateix que el botó de l'app (repetir-ho no canvia res) i deixa desfer-ho
async function marca(n, f) {
  const d = n.data || {}, x = d.l && d.l[0], cfg = await llegeix('cfg'); if (!x || !x.u || !cfg) return obre('ent');
  let r = null; try { r = await crida(cfg, f, [x.u], 25000); } catch (e) {}
  if (!r || r.error) return mostra(n.tag || 'ent', x.t, (f === 'entregada' ? 'No s\'ha pogut marcar com a entregada.' : 'No s\'ha pogut desfer.') + ' Obre l\'app.', { data: d, actions: f === 'entregada' ? ACC_ENT : [] });
  await mostra(n.tag || 'ent', x.t, f === 'entregada' ? 'Marcada com a entregada.' : x.b, { silent: true, renotify: false, data: Object.assign({}, d, f === 'entregada' ? { g: 'fet' } : { g: 'ent' }), actions: f === 'entregada' ? [{ action: 'desfes', title: 'Desfés' }] : ACC_ENT });
  return diu({ ap: 'dades' });
}
async function obre(v) {
  const l = await finestres(), w = l.find(x => x.focused) || l[0];
  if (w) { try { await w.focus(); } catch (e) {} w.postMessage({ ap: 'obre', v: v }); return; }
  return self.clients.openWindow('./' + (v ? '?v=' + v : ''));
}
self.addEventListener('notificationclick', e => {
  const n = e.notification, v = String(n.data && n.data.v || ''); n.close();
  e.waitUntil(e.action === 'ent' ? marca(n, 'entregada') : e.action === 'desfes' ? marca(n, 'desfesEntrega') : obre(/^(ent|camp|proves|priv|avui|ml)$/.test(v) ? v : ''));
});
// El navegador ha canviat l'adreça d'aquest aparell: es dona la nova a l'script
self.addEventListener('pushsubscriptionchange', e => e.waitUntil((async () => {
  const cfg = await llegeix('cfg'); if (!cfg || !cfg.d || !cfg.pk) return;
  const k = Uint8Array.from(atob(cfg.pk.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const s = e.newSubscription || await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k });
  await crida(cfg, 'pushAlta', [cfg.d, s.endpoint], 25000);
})().catch(() => {})));
