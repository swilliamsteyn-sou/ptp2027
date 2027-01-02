/* Service worker: aset statis cache-dulu + segarkan di latar; navigasi jaringan-dulu dengan cadangan offline.
   Permintaan ke Google Apps Script TIDAK PERNAH di-cache di sini (data diatur lapisan data aplikasi). */
const VERSI = '1.6.0';
const CACHE = 'ptp2027-' + VERSI + '-merek3';
const ASET = ['./', './index.html', './manifest.json', './css/style.css?v=' + VERSI, './js/config.js?v=' + VERSI, './js/ikon.js?v=' + VERSI, './js/rumus.js?v=' + VERSI,
  './js/inti.js?v=' + VERSI, './js/grafik.js?v=' + VERSI, './js/xlsx.js?v=' + VERSI, './js/hal-dashboard.js?v=' + VERSI, './js/hal-entry.js?v=' + VERSI, './js/hal-nearmiss.js?v=' + VERSI,
  './js/hal-laporan.js?v=' + VERSI, './js/hal-monitoring.js?v=' + VERSI, './js/hal-master.js?v=' + VERSI, './js/hal-pengguna.js?v=' + VERSI,
  './js/hal-sistem.js?v=' + VERSI, './js/app.js?v=' + VERSI, './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/logo-ikon.png', './icons/logo-ptp.webp', './icons/ikon-menu.webp', './icons/favicon-32.png', './icons/favicon-48.png', './icons/latar-masuk.jpg'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASET.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;            // GAS & sumber luar: langsung ke jaringan
  if (u.pathname.endsWith('/privasi.html')) return;                                        // halaman biasa: jangan menimpa index.html di cache offline
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then((r) => { const s = r.clone(); caches.open(CACHE).then((c) => c.put('./index.html', s)); return r; }).catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(e.request).then((hit) => {
    const jar = fetch(e.request).then((r) => { if (r.ok) { const s = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, s)); } return r; }).catch(() => hit);
    return hit || jar;
  }));
});
