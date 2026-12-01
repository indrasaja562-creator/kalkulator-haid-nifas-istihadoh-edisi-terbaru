/* ==========================================================================
   sw.js — Service worker Kalkulator Fiqih Wanita (situs statis GitHub Pages)
   --------------------------------------------------------------------------
   Strategi:
   - Navigasi (perpindahan halaman): network-first, jatuh ke cache, lalu ke
     halaman utama sebagai fallback offline.
   - Aset same-origin (font lokal, gambar, ikon, CSS): cache-first; bila
     belum ada di cache, ambil dari jaringan lalu simpan ke cache runtime.
   - Request lintas-origin (mis. Google Fonts — sudah tidak dipakai lagi
     sejak font di-self-host) TIDAK PERNAH di-cache: diteruskan apa adanya.
   - Cache ber-versi: naikkan CACHE_VERSION tiap deploy agar cache lama
     dibersihkan di event activate dan tidak menahan versi baru.
   ========================================================================== */
var CACHE_VERSION = 'kfw-pwa-v2';
var PRECACHE = CACHE_VERSION + '-precache';
var RUNTIME = CACHE_VERSION + '-runtime';

/* App shell + aset yang dirujuk halaman (path relatif terhadap sw.js di root). */
var PRECACHE_URLS = [
  './',
  'index.html',
  'tentang.html',
  'kontak.html',
  'kebijakan-privasi.html',
  'app-theme.css',
  'manifest.webmanifest',
  /* Font lokal (self-hosted, pengganti Google Fonts) */
  'assets/fonts/PlusJakartaSans-Light.ttf',
  'assets/fonts/PlusJakartaSans-Regular.ttf',
  'assets/fonts/PlusJakartaSans-Medium.ttf',
  'assets/fonts/PlusJakartaSans-SemiBold.ttf',
  'assets/fonts/PlusJakartaSans-Bold.ttf',
  'assets/fonts/PlusJakartaSans-ExtraBold.ttf',
  'assets/fonts/Amiri-Regular.ttf',
  'assets/fonts/Amiri-Bold.ttf',
  'assets/fonts/Amiri-Italic.ttf',
  /* Ikon PWA + logo */
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/icons/icon-512-maskable.png',
  'assets/icons/icon-180.png',
  'assets/ic-launcher.png',
  'assets/logo-aplikasi.png',
  /* Ilustrasi & motif */
  'assets/ilustrasi-haid.jpg',
  'assets/ilustrasi-nifas.jpg',
  'assets/img-muslimah-splash.jpg',
  'assets/motif-haid.png',
  'assets/motif-nifas.png',
  /* Avatar profil (6 template) */
  'assets/avatar/avatar-arabesque-star.jpg',
  'assets/avatar/avatar-book-floral.jpg',
  'assets/avatar/avatar-clean-modern-drop.jpg',
  'assets/avatar/avatar-geometric-crescent.jpg',
  'assets/avatar/avatar-lotus-cycle.jpg',
  'assets/avatar/avatar-muslimah-profile.jpg'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(PRECACHE).then(function (cache) {
      return cache.addAll(PRECACHE_URLS);
    }).then(function () {
      /* Langsung aktif supaya deploy baru tidak tertahan worker lama. */
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== PRECACHE && key !== RUNTIME) return caches.delete(key);
        return undefined;
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  /* Hanya GET same-origin yang dikelola; sisanya (POST, lintas-origin
     seperti Google Fonts) diteruskan ke jaringan tanpa di-cache. */
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    /* Navigasi: coba jaringan dulu (supaya konten terbaru), bila gagal
       pakai cache, bila halaman itu belum pernah di-cache pakai beranda. */
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(RUNTIME).then(function (cache) { cache.put(req, copy); });
        return res;
      }).catch(function () {
        return caches.match(req, { ignoreSearch: true }).then(function (hit) {
          return hit || caches.match('index.html');
        });
      })
    );
    return;
  }

  /* Aset: cache-first (font/gambar/ikon/CSS sudah lengkap dari install). */
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(RUNTIME).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      });
    })
  );
});
