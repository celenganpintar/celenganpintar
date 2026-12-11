/* Service worker: tampilan & aset disimpan agar aplikasi terbuka cepat. Data dari Apps Script TIDAK pernah di-cache.
 * Setiap kali mengubah berkas frontend, naikkan VERSI. */
const VERSI = 'celengan-v2.0.0';
const ASET = [
  './', './index.html', './manifest.json', './css/app.css',
  './js/config.js', './js/logika.js', './js/ikon.js', './js/ui.js', './js/data.js',
  './js/hal-utama.js', './js/hal-siswa.js', './js/hal-lain.js', './js/app.js',
  './vendor/gsap.min.js', './vendor/ScrollTrigger.min.js', './vendor/motion.js', './vendor/lenis.min.js',
  './assets/jakarta.woff2', './assets/icon-192.png', './assets/icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSI).then((c) => c.addAll(ASET.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== VERSI).map((n) => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;      // API Google selalu lewat jaringan
  const kunci = req.mode === 'navigate' ? './index.html' : req;
  // config.js (alamat server) selalu dari jaringan dulu, cache hanya cadangan saat offline
  if (url.pathname.endsWith('/js/config.js')) {
    e.respondWith(fetch(req, { cache: 'no-store' }).then((res) => { if (res.ok) { const salinan = res.clone(); e.waitUntil(caches.open(VERSI).then((c) => c.put(req, salinan))); } return res; })
      .catch(() => caches.match(req, { ignoreSearch: true })));
    return;
  }
  // tampilkan dari cache, perbarui diam-diam untuk pembukaan berikutnya
  e.respondWith(caches.open(VERSI).then((c) => c.match(kunci, { ignoreSearch: true }).then((ada) => {
    const jaringan = fetch(req).then((res) => { if (res.ok) c.put(kunci, res.clone()); return res; });
    if (ada) { e.waitUntil(jaringan.catch(() => {})); return ada; }
    return jaringan;
  })));
});
