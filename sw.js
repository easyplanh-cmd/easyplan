// MANPRISA · trabajo sin red y actualizaciones (archivo generado en cada versión)
// La versión nueva se descarga sola. Si trae novedades para el puesto, se aplica al tocar "Actualizar"; si no, en segundo plano.
const CACHE = 'manprisa-3.4.2';
const BUILD = 'b09a60f7d5';
const STORE = CACHE + '-' + BUILD;
const NEWS_ROLES = ["interno", "director", "jefe", "sproy", "electrico", "hys", "contratista"]; // puestos con novedades; para los demás es una mejora menor
const SHELL = [
 "./",
 "./icons/apple-touch-icon.png",
 "./icons/icon-192.png",
 "./icons/icon-512.png",
 "./icons/icon-maskable-512.png",
 "./icons/xmas-maskable-512.png",
 "./index.html",
 "./manifest.webmanifest",
 "./manifest-desktop.webmanifest",
 "./vendor/docx.js",
 "./vendor/fa/css/all.min.css",
 "./vendor/fa/webfonts/fa-regular-400.woff2",
 "./vendor/fa/webfonts/fa-solid-900.woff2",
 "./vendor/fonts/inter-400.woff",
 "./vendor/fonts/inter-500.woff",
 "./vendor/fonts/inter-600.woff",
 "./vendor/fonts/inter-700.woff",
 "./vendor/fonts/inter-800.woff",
 "./vendor/fonts/inter.css",
 "./vendor/tailwind.js"
];
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(STORE);
    await c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })));
    if (!self.registration.active) return self.skipWaiting(); // primera instalación: entra de una vez
    // el aviso al teléfono lo manda el servidor, solo a los puestos con novedades
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const ks = await caches.keys();
    await Promise.all(ks.filter((k) => k !== STORE && k !== 'mpi-prefs').map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});
const NF_DAY = (s, o) => { try { return new Date(s + 'T12:00:00').toLocaleDateString('es', o); } catch (x) { return s; } };
const NF_CAP = (s) => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
function nfFmt(d) {
  const name = d.name || 'Trabajo';
  switch (d.k) {
    case 'req': return { title: d.prio === 'urgent' ? 'Solicitud urgente' : d.prio === 'priority' ? 'Solicitud prioritaria' : 'Solicitud nueva', body: name };
    case 'sch': return { title: name, body: 'Fue programada' };
    case 'run': return { title: name, body: 'En ejecución' };
    case 'done': return { title: name, body: 'Fue finalizada' };
    case 'note': return d.by ? { title: d.by, body: d.text || name } : { title: name, body: d.text || 'Nueva anotación' };
    case 'bill': return { title: name, body: 'Facturación por confirmar' };
    case 'upd': return { title: 'Nueva versión disponible', body: 'Versión ' + (d.ver || '') + ' · Toque para actualizar', alone: true };
    case 'test': return { title: 'Notificaciones funcionando', body: 'Así le llegarán los avisos aunque la app esté cerrada.', alone: true };
    case 'daily': {
      const p = [];
      d.today && p.push('Programados para hoy: ' + d.today);
      d.run && p.push('En ejecución: ' + d.run);
      d.pause && p.push('En pausa: ' + d.pause);
      d.req && p.push('Solicitudes por atender: ' + d.req);
      return { title: 'Resumen de hoy', body: p.length ? p.join('\n') : 'Sin trabajos pendientes para hoy', alone: true };
    }
  }
  return { title: d.title || 'Manprisa Team', body: d.body || '', alone: true };
}
const NF_UP = (s) => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
async function nfShow(d) {
  let vib = false;
  try { const r = await (await caches.open('mpi-prefs')).match('./__vib'); vib = !!r && (await r.text()) === '1'; } catch (x) {}
  const f = nfFmt(d), o = { badge: './badge.png', timestamp: Date.now(), data: { url: './', id: d.id || '', upd: d.k === 'upd' ? 1 : 0 } };
  vib && (o.vibrate = [200, 100, 200]);
  if (d.g && !f.alone) {
    const old = await self.registration.getNotifications({ tag: 'mpi-all' });
    const items = ((old[0] && old[0].data && old[0].data.items) || []).concat([{ t: f.title, b: f.body, id: d.id || '' }]).slice(-8);
    return self.registration.showNotification(items.length > 1 ? items.length + ' avisos nuevos' : f.title, Object.assign(o, { tag: 'mpi-all', renotify: true, body: items.length > 1 ? items.slice().reverse().map((i) => i.t + ': ' + NF_UP(String(i.b || '').split('\n')[0])).join('\n') : f.body, data: { url: './', id: items.length > 1 ? '' : (d.id || ''), items } }));
  }
  return self.registration.showNotification(f.title, Object.assign(o, { body: f.body, tag: d.k === 'daily' ? 'mpi-daily' : d.k === 'upd' ? 'mpi-update' : 'mpi-' + (d.k || 'x') + '-' + (d.id || Date.now()) }));
}
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(nfShow(d));
});
self.addEventListener('message', (e) => {
  if (e.data && e.data.mpiVer && e.ports && e.ports[0]) return e.ports[0].postMessage({ mpiVer: CACHE, roles: NEWS_ROLES });
  if (e.data && e.data.mpiSkip) return self.skipWaiting();
  if (e.data && e.data.mpiSample) e.waitUntil(nfShow(e.data.mpiSample));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const dt = e.notification.data || {}, id = dt.id || '', upd = !!dt.upd;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (cs) => {
    if (cs.length) { const c = cs[0]; try { await c.focus(); } catch (x) {} upd ? c.postMessage({ mpiUpd: 1 }) : id && c.postMessage({ mpiOpen: id }); return; }
    return self.clients.openWindow(upd ? './?upd=1' : id ? './?open=' + encodeURIComponent(id) : './');
  }));
});
self.addEventListener('periodicsync', (e) => {
  if (e.tag === 'mpi-upd') e.waitUntil(self.registration.update());
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(caches.open(STORE).then((c) => c.match('./index.html').then((hit) => hit || fetch(req).then((r) => { r.ok && c.put('./index.html', r.clone()); return r; }))).catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.open(STORE).then((c) => c.match(req).then((hit) => hit || fetch(req).then((r) => { r.ok && c.put(req, r.clone()); return r; }))));
});
