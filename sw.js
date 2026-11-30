/* Service worker: cache aset statis agar aplikasi terbuka instan. Panggilan ke backend (script.google.com) tidak pernah di-cache. */
const V = 'cp-v1-1-0';
const ASET = ['./', 'index.html', 'css/style.css', 'js/config.js', 'js/icons.js', 'js/api.js', 'js/ui.js', 'js/app.js', 'js/views-common.js', 'js/views-ortu.js', 'js/views-staff.js', 'js/views-serah.js', 'js/views-admin.js', 'manifest.json', 'icons/icon.svg', 'icons/icon-192.png',
  'fonts/plus-jakarta-sans-latin-400-normal.woff2', 'fonts/plus-jakarta-sans-latin-500-normal.woff2', 'fonts/plus-jakarta-sans-latin-600-normal.woff2', 'fonts/plus-jakarta-sans-latin-700-normal.woff2'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(ASET)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  /* stale-while-revalidate: tampil dari cache, perbarui di belakang layar */
  e.respondWith(caches.open(V).then(async c => {
    const hit = await c.match(r, { ignoreSearch: false });
    const net = fetch(r).then(res => { if (res && res.ok) c.put(r, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  }));
});
