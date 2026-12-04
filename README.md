# AZTECH — Progressive Web App (PWA) Katalog Produk

Aplikasi katalog produk resmi **AZTECH** berbasis **Progressive Web App (PWA)** yang modern, responsif, dan dapat dipasang langsung di perangkat Android melalui Google Chrome.

## Arsitektur Sistem (100% Gratis)
- **Frontend (PWA):** HTML5, CSS3, Vanilla JavaScript, Web App Manifest (`manifest.webmanifest`), dan Service Worker (`service-worker.js`) yang di-hosting gratis melalui **GitHub Pages (HTTPS)**.
- **Backend / API:** **Google Apps Script (V8 Runtime)** yang di-deploy sebagai Web App (`doGet` & `doPost`).
- **Database:** **Google Sheets** (3 sheet otomatis: `Produk`, `Pengaturan`, dan `Admin`).
- **Penyimpanan Foto:** **Google Drive** (folder otomatis `AZTECH_Catalog_Images` dengan izin baca publik).

---

## Struktur Folder Proyek
```text
aztech-catalog-pwa/
├── README.md                  # Panduan instalasi & deployment
├── Code.gs                    # Kode backend Google Apps Script
├── index.html                 # Aplikasi utama PWA (Pengunjung & Panel Admin)
├── manifest.webmanifest       # Konfigurasi instalasi PWA
├── service-worker.js          # Strategi cache offline & auto-update
├── offline.html               # Halaman cadangan saat perangkat offline
├── SEMUA_KODE_AZTECH.txt      # Gabungan seluruh kode teks untuk copy-paste cepat
└── assets/
    ├── logo-aztech.jpg        # Logo utama AZTECH
    ├── icon-192.png           # Ikon PWA 192x192 px
    └── icon-512.png           # Ikon PWA 512x512 px
```

---
