var CACHE_VERSION = "akzitech-pwa-v36.0.0";
var STATIC_CACHE = CACHE_VERSION + "-static";

var CORE_ASSETS = [
  "./",
  "./index.html",
  "./offline.html",
  "./manifest.webmanifest",
  "./assets/img_logo_rev.png",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/about/toko_akzitech_depan.jpg",
  "./assets/about/etalase_akzitech.jpg",
  "./assets/about/tim_teknisi_akzitech.jpg",
  "./assets/services/layanan_1_laptop_second.jpg",
  "./assets/services/layanan_2_konsultasi_cek.jpg",
  "./assets/services/layanan_3_sparepart_aksesoris.jpg",
  "./assets/services/layanan_4_aplikasi_website.jpg",
  "./assets/services/layanan_5_rakit_pc.jpg"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(STATIC_CACHE).then(function (cache) {
      return cache.addAll(CORE_ASSETS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (cacheNames) {
      return Promise.all(
        cacheNames.map(function (name) {
          if (name !== STATIC_CACHE) {
            return caches.delete(name);
          }
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("message", function (event) {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;

  var url = new URL(req.url);

  if (url.hostname.indexOf("script.google.com") !== -1 || url.hostname.indexOf("script.googleusercontent.com") !== -1) {
    event.respondWith(
      fetch(req).catch(function () {
        return new Response(JSON.stringify({
          ok: false,
          offline: true,
          error: "Anda sedang offline. Sambungkan internet untuk memuat data terbaru."
        }), {
          headers: { "Content-Type": "application/json" }
        });
      })
    );
    return;
  }

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then(function (networkRes) {
          var resClone = networkRes.clone();
          caches.open(STATIC_CACHE).then(function (cache) {
            cache.put(req, resClone);
          });
          return networkRes;
        })
        .catch(function () {
          return caches.match(req).then(function (cached) {
            return cached || caches.match("./offline.html");
          });
        })
    );
    return;
  }

  if (url.origin === self.location.origin || url.hostname === "cdn.datatables.net" || url.hostname === "code.jquery.com" || url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    event.respondWith(
      caches.match(req).then(function (cached) {
        if (cached) return cached;
        return fetch(req).then(function (networkRes) {
          if (networkRes && networkRes.status === 200) {
            var copy = networkRes.clone();
            caches.open(STATIC_CACHE).then(function (cache) {
              cache.put(req, copy);
            });
          }
          return networkRes;
        });
      })
    );
  }
});
