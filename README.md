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

## Ringkasan Langkah Pemasangan

1. **Siapkan Database & Backend:**
   - Buat Google Spreadsheet baru di [sheets.google.com](https://sheets.google.com).
   - Klik menu **Extensions (Ekstensi) > Apps Script**.
   - Salin seluruh isi file `Code.gs` ke dalam editor Apps Script, lalu simpan (**Ctrl+S**).
   - Pilih fungsi `setupAwalAztech` di toolbar atas dan klik **Run (Jalankan)**. Berikan izin akses Google saat diminta.
   - *(Opsional)* Jalankan fungsi `isiDataDemoAztech` jika ingin mengisi 4 contoh produk awal.
   - Klik **Deploy > New deployment > Web app**:
     - **Execute as:** `Me` (Saya)
     - **Who has access:** `Anyone` (Siapa saja)
   - Salin **Web app URL** yang muncul (`https://script.google.com/macros/s/.../exec`).

2. **Hubungkan Frontend & Unggah ke GitHub Pages:**
   - Buka file `index.html`, cari baris `var APPS_SCRIPT_WEB_APP_URL = "";` lalu tempelkan URL Web App di dalam tanda kutip.
   - Buat repository baru di GitHub (Public), unggah seluruh isi folder `aztech-catalog-pwa` (termasuk folder `assets/`).
   - Aktifkan **Settings > Pages > Deploy from a branch (`main` / `root`)**.
   - Buka alamat GitHub Pages Anda di Chrome Android dan pilih **Tambahkan ke Layar Utama / Install App**.

3. **Login Admin Pertama Kali:**
   - Klik tombol **Admin** di kanan atas aplikasi.
   - **Username:** `admin`
   - **Password:** `AdminAztech123!`
   - Segera ubah password di tab **Keamanan Akun** setelah berhasil masuk.
