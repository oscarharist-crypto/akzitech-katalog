/**
 * ============================================================================
 * AKZITECH PRODUCT CATALOG - BACKEND API (GOOGLE APPS SCRIPT V8)
 * ============================================================================
 * Arsitektur:
 * - Frontend : GitHub Pages (HTTPS, PWA, Service Worker)
 * - Backend  : Google Apps Script Web App (doGet & doPost)
 * - Database : Google Sheets
 * - Storage  : Google Drive (Folder publik untuk foto produk & banner)
 *
 * PETUNJUK KONFIGURASI AWAL:
 * 1. Buka Google Sheets baru, salin SPREADSHEET_ID dari URL browser:
 *    https://docs.google.com/spreadsheets/d/[SPREADSHEET_ID_DISINI]/edit
 * 2. Jalankan fungsi `setupAwalAztech()` dari editor Apps Script untuk membuat
 *    struktur sheet otomatis dan mengatur Script Properties.
 * 3. (Opsional) Jalankan `isiDataDemoAztech()` jika ingin mengisi contoh produk.
 * ============================================================================
 */

// [WAJIB DIISI JIKA SCRIPT STANDALONE] Masukkan ID Google Spreadsheet Anda di sini,
// atau kosongkan jika Apps Script dibuka langsung dari menu Extensions > Apps Script di Spreadsheet.
var DEFAULT_SPREADSHEET_ID = "";

var SHEET_NAMES = {
  PRODUK: "Produk",
  PENGATURAN: "Pengaturan",
  ADMIN: "Admin"
};

var PRODUCT_HEADERS = [
  "id",
  "nama",
  "harga_asli",
  "harga_diskon",
  "foto_1",
  "foto_2",
  "foto_3",
  "deskripsi",
  "kategori",
  "status",
  "created_at",
  "updated_at"
];

var SETTING_DEFAULTS = [
  ["store_name", "AKZITECH"],
  ["whatsapp_number", "6281234567890"],
  ["footer_text", "Solusi Teknologi & Perangkat Elektronik Terpercaya."],
  ["contact_email", "halo@aztech.id"],
  ["instagram_url", "https://instagram.com/"],
  ["catalog_subtitle", "Temukan perangkat teknologi unggulan dengan harga terbaik"],
  ["banner_1_image", ""],
  ["banner_2_image", ""],
  ["banner_3_image", ""],
  ["banner_4_image", ""],
  ["banner_5_image", ""]
];

/**
 * Mengambil instance Spreadsheet aktif atau berdasarkan ID yang tersimpan.
 */
function getSpreadsheet_() {
  var props = PropertiesService.getScriptProperties();
  var savedId = props.getProperty("SPREADSHEET_ID") || DEFAULT_SPREADSHEET_ID;

  if (savedId && savedId.trim() !== "") {
    try {
      return SpreadsheetApp.openById(savedId.trim());
    } catch (e) {
      // Lanjut cek active spreadsheet jika ID tersimpan tidak valid
    }
  }

  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) {
    props.setProperty("SPREADSHEET_ID", active.getId());
    return active;
  }

  throw new Error("SPREADSHEET_ID belum diatur. Buka Extensions > Apps Script dari Google Sheets Anda atau isi DEFAULT_SPREADSHEET_ID.");
}

/**
 * Menghasilkan hash SHA-256 dalam format hex string.
 */
function sha256Hex_(input) {
  var rawHash = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, input, Utilities.Charset.UTF_8);
  var hex = "";
  for (var i = 0; i < rawHash.length; i++) {
    var byteVal = rawHash[i];
    if (byteVal < 0) byteVal += 256;
    var byteStr = byteVal.toString(16);
    if (byteStr.length === 1) byteStr = "0" + byteStr;
    hex += byteStr;
  }
  return hex;
}

/**
 * Membuat JSON Response standar untuk Web App.
 * Catatan CORS: Google Apps Script secara otomatis menambahkan header
 * Access-Control-Allow-Origin: * pada ContentService JSON output jika Web App
 * di-deploy dengan akses "Anyone" (Siapa saja).
 */
function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * FUNGSI SETUP AWAL OTOMATIS
 * Aman dijalankan berkali-kali: tidak menghapus data yang sudah ada.
 */
function getOrCreateDriveFolder_(props) {
  var folderId = props.getProperty("DRIVE_FOLDER_ID");
  var folder = null;
  if (folderId) {
    try {
      folder = DriveApp.getFolderById(folderId);
      // Pastikan folder tidak berada di Trash
      if (folder.isTrashed()) {
        folder = null;
      }
    } catch (e) {
      folder = null;
    }
  }
  if (!folder) {
    var existingFolders = DriveApp.getFoldersByName("AKZITECH_Catalog_Images");
    while (existingFolders.hasNext()) {
      var candidate = existingFolders.next();
      if (!candidate.isTrashed()) {
        folder = candidate;
        break;
      }
    }
    if (!folder) {
      folder = DriveApp.createFolder("AKZITECH_Catalog_Images");
    }
    try {
      folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (shareErr) {
      Logger.log("Catatan izin folder Drive: " + shareErr.message);
    }
    props.setProperty("DRIVE_FOLDER_ID", folder.getId());
  }
  return folder;
}

function setupAwalAztech() {
  var ss = getSpreadsheet_();
  var props = PropertiesService.getScriptProperties();
  props.setProperty("SPREADSHEET_ID", ss.getId());

  // 1. Setup Sheet Produk
  var sheetProduk = ss.getSheetByName(SHEET_NAMES.PRODUK);
  if (!sheetProduk) {
    sheetProduk = ss.insertSheet(SHEET_NAMES.PRODUK);
  }
  if (sheetProduk.getLastRow() === 0) {
    sheetProduk.appendRow(PRODUCT_HEADERS);
    sheetProduk.getRange(1, 1, 1, PRODUCT_HEADERS.length).setFontWeight("bold").setBackground("#0284c7").setFontColor("#ffffff");
    sheetProduk.setFrozenRows(1);
  }

  // 2. Setup Sheet Pengaturan (bersihkan baris lama banner_*_title / banner_*_link tanpa deleteRow satu per satu)
  var sheetSetting = ss.getSheetByName(SHEET_NAMES.PENGATURAN);
  if (!sheetSetting) {
    sheetSetting = ss.insertSheet(SHEET_NAMES.PENGATURAN);
  }
  if (sheetSetting.getLastRow() === 0) {
    sheetSetting.appendRow(["key", "value"]);
    sheetSetting.getRange(1, 1, 1, 2).setFontWeight("bold").setBackground("#0284c7").setFontColor("#ffffff");
    sheetSetting.setFrozenRows(1);
  }

  var legacyKeys = {
    "banner_1_title": true, "banner_1_link": true,
    "banner_2_title": true, "banner_2_link": true,
    "banner_3_title": true, "banner_3_link": true,
    "banner_4_title": true, "banner_4_link": true,
    "banner_5_title": true, "banner_5_link": true
  };

  var rawSettingRows = sheetSetting.getDataRange().getValues();
  var preservedMap = {};
  var orderedKeys = [];
  var hasLegacy = false;

  for (var i = 1; i < rawSettingRows.length; i++) {
    var kStr = String(rawSettingRows[i][0] || "").trim();
    if (!kStr) continue;
    if (legacyKeys[kStr]) {
      hasLegacy = true;
      continue;
    }
    if (preservedMap[kStr] === undefined) {
      orderedKeys.push(kStr);
    }
    preservedMap[kStr] = rawSettingRows[i][1] !== undefined ? rawSettingRows[i][1] : "";
  }

  for (var j = 0; j < SETTING_DEFAULTS.length; j++) {
    var defKey = SETTING_DEFAULTS[j][0];
    if (preservedMap[defKey] === undefined) {
      orderedKeys.push(defKey);
      preservedMap[defKey] = SETTING_DEFAULTS[j][1];
    }
  }

  if (hasLegacy || rawSettingRows.length <= 1 || orderedKeys.length !== (rawSettingRows.length - 1)) {
    var finalRows = [["key", "value"]];
    for (var m = 0; m < orderedKeys.length; m++) {
      finalRows.push([orderedKeys[m], preservedMap[orderedKeys[m]]]);
    }
    sheetSetting.clearContents();
    sheetSetting.getRange(1, 1, finalRows.length, 2).setValues(finalRows);
    sheetSetting.getRange(1, 1, 1, 2).setFontWeight("bold").setBackground("#0284c7").setFontColor("#ffffff");
    sheetSetting.setFrozenRows(1);
  }

  // 3. Setup Sheet Admin (Menyimpan username & hash password + salt, BUKAN plaintext)
  var sheetAdmin = ss.getSheetByName(SHEET_NAMES.ADMIN);
  if (!sheetAdmin) {
    sheetAdmin = ss.insertSheet(SHEET_NAMES.ADMIN);
  }
  if (sheetAdmin.getLastRow() === 0) {
    sheetAdmin.appendRow(["username", "password_hash", "salt", "updated_at"]);
    sheetAdmin.getRange(1, 1, 1, 4).setFontWeight("bold").setBackground("#0f172a").setFontColor("#ffffff");
    sheetAdmin.setFrozenRows(1);

    // Buat akun admin default pertama kali (Password default: AdminAztech123!)
    // Segera ganti password ini dari menu Pengaturan Admin setelah login pertama!
    var defaultSalt = Utilities.getUuid();
    var defaultPass = "AdminAztech123!";
    var defaultHash = sha256Hex_(defaultSalt + ":" + defaultPass);
    sheetAdmin.appendRow(["admin", defaultHash, defaultSalt, new Date().toISOString()]);
  }

  // 4. Siapkan Folder Google Drive untuk penyimpanan foto produk & banner
  var folder = getOrCreateDriveFolder_(props);

  Logger.log("=== SETUP AKZITECH SELESAI ===");
  Logger.log("Spreadsheet ID : " + ss.getId());
  Logger.log("Drive Folder ID: " + folder.getId());
  Logger.log("Login Awal     : username = admin | password = AdminAztech123!");
  Logger.log("PENTING: Segera ganti password admin setelah login pertama kali!");
}

/**
 * FUNGSI OPSIONAL: Mengisi 4 data produk contoh agar katalog tidak kosong saat diuji.
 * Jalankan secara manual hanya jika Anda ingin data demo.
 */
function isiDataDemoAztech() {
  setupAwalAztech();
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(SHEET_NAMES.PRODUK);
  var now = new Date().toISOString();

  var demoItems = [
    [
      "AZT-" + Date.now() + "-1",
      "AKZITECH ProBook X14 Ultrabook Core i7",
      14500000,
      12850000,
      "https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1525547719571-a2d4ac8945e2?auto=format&fit=crop&w=900&q=80",
      "Laptop kerja tipis dengan bodi aluminium CNC, prosesor generasi terbaru, RAM 16GB LPDDR5, SSD NVMe 512GB, dan layar IPS 14 inci 100% sRGB. Cocok untuk profesional, developer, dan kreator konten.",
      "Laptop",
      "tampil",
      now,
      now
    ],
    [
      "AZT-" + Date.now() + "-2",
      "AKZITECH SonicPulse ANC Wireless Headphones",
      1890000,
      1390000,
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1583394838336-acd977736f90?auto=format&fit=crop&w=900&q=80",
      "",
      "Headphone nirkabel dengan Active Noise Cancellation hingga -42dB, baterai tahan 45 jam, dukungan multipoint Bluetooth 5.4, serta bantalan memory foam ultra nyaman untuk pemakaian seharian.",
      "Audio",
      "tampil",
      now,
      now
    ],
    [
      "AZT-" + Date.now() + "-3",
      "AKZITECH ChronoFit AMOLED Smartwatch",
      1450000,
      999000,
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=900&q=80",
      "",
      "Smartwatch layar AMOLED 1.43 inci Always-On Display, GPS bawaan, pemantau detak jantung & SpO2 24 jam, tahan air 5ATM, dan daya tahan baterai hingga 14 hari.",
      "Wearable",
      "tampil",
      now,
      now
    ],
    [
      "AZT-" + Date.now() + "-4",
      "AKZITECH VoltCore GaN Fast Charger 100W 4-Port",
      650000,
      475000,
      "https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=900&q=80",
      "",
      "",
      "Adaptor pengisian cepat teknologi Gallium Nitride (GaN) 100W dengan 3 port USB-C PD dan 1 port USB-A. Mampu mengisi daya laptop, tablet, dan smartphone secara bersamaan dengan proteksi suhu pintar.",
      "Aksesoris",
      "tampil",
      now,
      now
    ]
  ];

  for (var i = 0; i < demoItems.length; i++) {
    sheet.appendRow(demoItems[i]);
  }
  Logger.log("4 produk demo berhasil ditambahkan ke sheet Produk.");
}

/**
 * Mengambil seluruh pengaturan sebagai objek key-value.
 */
function getSettingsMap_() {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(SHEET_NAMES.PENGATURAN);
  var map = {};
  for (var d = 0; d < SETTING_DEFAULTS.length; d++) {
    map[SETTING_DEFAULTS[d][0]] = SETTING_DEFAULTS[d][1];
  }
  if (!sheet) return map;

  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    var key = String(rows[i][0] || "").trim();
    if (key) {
      map[key] = String(rows[i][1] !== undefined ? rows[i][1] : "");
    }
  }
  return map;
}

/**
 * Mengambil daftar produk. Jika includeHidden = false, hanya produk berstatus 'tampil'.
 */
function getProductsList_(includeHidden) {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(SHEET_NAMES.PRODUK);
  if (!sheet) return [];

  var rows = sheet.getDataRange().getValues();
  if (rows.length <= 1) return [];

  var list = [];
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    var id = String(r[0] || "").trim();
    if (!id) continue;

    var status = String(r[9] || "tampil").trim().toLowerCase();
    if (!includeHidden && status !== "tampil") {
      continue;
    }

    list.push({
      id: id,
      nama: String(r[1] || ""),
      harga_asli: Number(r[2]) || 0,
      harga_diskon: Number(r[3]) || 0,
      foto_1: String(r[4] || ""),
      foto_2: String(r[5] || ""),
      foto_3: String(r[6] || ""),
      deskripsi: String(r[7] || ""),
      kategori: String(r[8] || "Umum"),
      status: status,
      created_at: String(r[10] || ""),
      updated_at: String(r[11] || "")
    });
  }
  return list;
}

/**
 * Verifikasi kredensial admin & pembuatan session token berbatas waktu (CacheService).
 */
function verifyAdminCredentials_(username, password) {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(SHEET_NAMES.ADMIN);
  if (!sheet) return false;

  var rows = sheet.getDataRange().getValues();
  var cleanUser = String(username || "").trim();
  var cleanPass = String(password || "");

  for (var i = 1; i < rows.length; i++) {
    var rowUser = String(rows[i][0] || "").trim();
    var rowHash = String(rows[i][1] || "").trim();
    var rowSalt = String(rows[i][2] || "").trim();
    if (rowUser === cleanUser && rowHash && rowSalt) {
      var computed = sha256Hex_(rowSalt + ":" + cleanPass);
      if (computed === rowHash) {
        return true;
      }
    }
  }
  return false;
}

function createAdminSession_(username) {
  var token = Utilities.getUuid() + "-" + sha256Hex_(username + ":" + Date.now() + ":" + Math.random()).slice(0, 24);
  var cache = CacheService.getScriptCache();
  // Berlaku 6 jam (21600 detik - batas maksimal CacheService Apps Script)
  cache.put("ADMIN_TOKEN_" + token, username, 21600);
  return token;
}

function validateAdminToken_(token) {
  if (!token || typeof token !== "string") return null;
  var cleanToken = token.trim();
  if (!cleanToken) return null;
  var cache = CacheService.getScriptCache();
  var username = cache.get("ADMIN_TOKEN_" + cleanToken);
  if (username) {
    // Perpanjang masa aktif token setiap kali admin beraktivitas
    cache.put("ADMIN_TOKEN_" + cleanToken, username, 21600);
    return username;
  }
  return null;
}

function invalidateAdminToken_(token) {
  if (!token) return;
  var cache = CacheService.getScriptCache();
  cache.remove("ADMIN_TOKEN_" + String(token).trim());
}

/**
 * Validasi input produk di sisi server.
 */
function validateProductInput_(data) {
  var nama = String(data.nama || "").trim();
  var hargaAsli = Number(data.harga_asli);
  var hargaDiskon = Number(data.harga_diskon);
  var foto1 = String(data.foto_1 || "").trim();
  var foto2 = String(data.foto_2 || "").trim();
  var foto3 = String(data.foto_3 || "").trim();
  var deskripsi = String(data.deskripsi || "").trim();
  var kategori = String(data.kategori || "Umum").trim();
  var status = String(data.status || "tampil").trim().toLowerCase();

  if (!nama || nama.length < 2 || nama.length > 160) {
    throw new Error("Nama produk wajib diisi (2 - 160 karakter).");
  }
  if (isNaN(hargaAsli) || hargaAsli < 0) {
    throw new Error("Harga sebelum diskon harus berupa angka valid (>= 0).");
  }
  if (isNaN(hargaDiskon) || hargaDiskon <= 0) {
    throw new Error("Harga sesudah diskon wajib diisi dan lebih dari 0.");
  }
  if (hargaAsli > 0 && hargaDiskon > hargaAsli) {
    throw new Error("Harga sesudah diskon tidak boleh lebih besar dari harga sebelum diskon.");
  }
  if (!foto1 || !/^https?:\/\//i.test(foto1)) {
    throw new Error("Foto utama (Foto 1) wajib berupa URL gambar yang valid (https://...).");
  }
  if (foto2 && !/^https?:\/\//i.test(foto2)) {
    throw new Error("URL Foto 2 tidak valid.");
  }
  if (foto3 && !/^https?:\/\//i.test(foto3)) {
    throw new Error("URL Foto 3 tidak valid.");
  }
  if (!deskripsi || deskripsi.length < 5 || deskripsi.length > 4000) {
    throw new Error("Deskripsi produk wajib diisi (5 - 4000 karakter).");
  }
  if (status !== "tampil" && status !== "sembunyi") {
    status = "tampil";
  }

  return {
    nama: nama,
    harga_asli: hargaAsli,
    harga_diskon: hargaDiskon,
    foto_1: foto1,
    foto_2: foto2,
    foto_3: foto3,
    deskripsi: deskripsi,
    kategori: kategori || "Umum",
    status: status
  };
}

/**
 * Unggah gambar Base64 ke Google Drive dan kembalikan URL publik langsung.
 */
function uploadImageToDrive_(base64Data, mimeType, fileName) {
  var allowedTypes = ["image/jpeg", "image/png", "image/webp"];
  if (allowedTypes.indexOf(mimeType) === -1) {
    throw new Error("Format gambar tidak didukung. Gunakan JPG, PNG, atau WEBP.");
  }

  var rawBase64 = String(base64Data || "");
  var commaIdx = rawBase64.indexOf(",");
  if (commaIdx !== -1) {
    rawBase64 = rawBase64.substring(commaIdx + 1);
  }

  var bytes = Utilities.base64Decode(rawBase64);
  // Batas maksimal 2.5 MB untuk menjaga kecepatan muat dan mencegah timeout Apps Script
  if (bytes.length > 2.5 * 1024 * 1024) {
    throw new Error("Ukuran gambar melebihi batas 2.5 MB setelah kompresi.");
  }

  var props = PropertiesService.getScriptProperties();
  var folder = getOrCreateDriveFolder_(props);

  var safeName = "aztech_" + Date.now() + "_" + String(fileName || "image").replace(/[^a-zA-Z0-9._-]/g, "_");
  var blob = Utilities.newBlob(bytes, mimeType, safeName);
  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  var fileId = file.getId();
  // Format URL thumbnail resolusi tinggi Google Drive yang stabil untuk tag <img>
  var publicUrl = "https://drive.google.com/thumbnail?id=" + fileId + "&sz=w1200";
  return {
    fileId: fileId,
    url: publicUrl
  };
}

/**
 * Mengekstrak Google Drive File ID dari berbagai format URL Drive.
 */
function extractDriveFileIdFromUrl_(url) {
  if (!url || typeof url !== "string") return null;
  var clean = url.trim();
  if (!clean) return null;

  // Format: https://drive.google.com/thumbnail?id=FILE_ID&sz=w1200 atau open?id=FILE_ID atau uc?id=FILE_ID
  var idParamMatch = clean.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
  if (idParamMatch && idParamMatch[1]) {
    return idParamMatch[1];
  }

  // Format: https://drive.google.com/file/d/FILE_ID/view
  var filePathMatch = clean.match(/\/file\/d\/([a-zA-Z0-9_-]{15,})/);
  if (filePathMatch && filePathMatch[1]) {
    return filePathMatch[1];
  }

  return null;
}

/**
 * Mengambil gambar produk (Foto 1) sebagai Base64 agar bebas CORS saat Web Share API dipanggil.
 */
function getProductImageBase64_(imageUrl) {
  var cleanUrl = String(imageUrl || "").trim();
  if (!cleanUrl) {
    throw new Error("URL gambar kosong.");
  }

  var fileId = extractDriveFileIdFromUrl_(cleanUrl);
  if (fileId) {
    var file = DriveApp.getFileById(fileId);
    if (file.isTrashed()) {
      throw new Error("File gambar sudah dihapus.");
    }
    var blob = file.getBlob();
    var mimeType = blob.getContentType() || "image/jpeg";
    var base64Str = Utilities.base64Encode(blob.getBytes());
    return {
      mimeType: mimeType,
      base64: base64Str
    };
  }

  // Fallback jika foto_1 menggunakan URL eksternal (non-Google Drive)
  var resp = UrlFetchApp.fetch(cleanUrl, { muteHttpExceptions: true });
  if (resp.getResponseCode() !== 200) {
    throw new Error("Gagal mengambil gambar dari sumber eksternal.");
  }
  var extBlob = resp.getBlob();
  return {
    mimeType: extBlob.getContentType() || "image/jpeg",
    base64: Utilities.base64Encode(extBlob.getBytes())
  };
}

/**
 * Menghapus file gambar terkait produk di folder Google Drive AKZITECH_Catalog_Images.
 * Hanya menghapus file yang benar-benar berada di dalam folder katalog agar aman.
 */
function deleteProductImagesFromDrive_(imageUrls) {
  var deletedCount = 0;
  if (!imageUrls || !imageUrls.length) return deletedCount;

  var props = PropertiesService.getScriptProperties();
  var catalogFolder = getOrCreateDriveFolder_(props);
  var catalogFolderId = catalogFolder.getId();

  var processedIds = {};
  for (var i = 0; i < imageUrls.length; i++) {
    var fileId = extractDriveFileIdFromUrl_(imageUrls[i]);
    if (!fileId || processedIds[fileId]) continue;
    processedIds[fileId] = true;

    try {
      var file = DriveApp.getFileById(fileId);
      if (file.isTrashed()) continue;

      // Pastikan file berada di dalam folder AKZITECH_Catalog_Images
      var parents = file.getParents();
      var isInCatalogFolder = false;
      while (parents.hasNext()) {
        var parentFolder = parents.next();
        if (parentFolder.getId() === catalogFolderId) {
          isInCatalogFolder = true;
          break;
        }
      }

      if (isInCatalogFolder) {
        file.setTrashed(true);
        deletedCount++;
      }
    } catch (e) {
      Logger.log("Gagal menghapus file gambar Drive (ID: " + fileId + "): " + e.message);
    }
  }

  return deletedCount;
}

/**
 * ENDPOINT GET: Mengambil data katalog publik (produk tampil + pengaturan).
 */
function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action) : "getCatalog";

    if (action === "getCatalog") {
      var settings = getSettingsMap_();
      var products = getProductsList_(false);
      return jsonResponse_({
        ok: true,
        settings: settings,
        products: products,
        timestamp: new Date().toISOString()
      });
    }

    if (action === "ping") {
      return jsonResponse_({
        ok: true,
        service: "AKZITECH Catalog API",
        version: "1.0.0",
        timestamp: new Date().toISOString()
      });
    }

    if (action === "getProductImage") {
      var imgUrl = (e && e.parameter && e.parameter.url) ? String(e.parameter.url) : "";
      var imgData = getProductImageBase64_(imgUrl);
      return jsonResponse_({
        ok: true,
        mimeType: imgData.mimeType,
        base64: imgData.base64
      });
    }

    return jsonResponse_({
      ok: false,
      error: "Aksi GET tidak dikenali."
    });
  } catch (err) {
    console.error("doGet Error:", err);
    return jsonResponse_({
      ok: false,
      error: "Terjadi kesalahan server saat memuat data katalog."
    });
  }
}

/**
 * ENDPOINT POST: Autentikasi Admin & Operasi CRUD Terproteksi.
 * Menggunakan Content-Type text/plain dari frontend agar menghindari CORS preflight OPTIONS,
 * namun tetap mem-parsing body JSON secara ketat di sisi server.
 */
function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse_({ ok: false, error: "Payload request kosong." });
    }

    var body;
    try {
      body = JSON.parse(e.postData.contents);
    } catch (parseErr) {
      return jsonResponse_({ ok: false, error: "Format JSON tidak valid." });
    }

    var action = String(body.action || "").trim();

    // 1. LOGIN ADMIN
    if (action === "login") {
      var username = String(body.username || "").trim();
      var password = String(body.password || "");
      if (!username || !password) {
        return jsonResponse_({ ok: false, error: "Username dan password wajib diisi." });
      }

      if (!verifyAdminCredentials_(username, password)) {
        // Jeda singkat untuk memperlambat brute-force
        Utilities.sleep(600);
        return jsonResponse_({ ok: false, error: "Username atau password salah." });
      }

      var token = createAdminSession_(username);
      return jsonResponse_({
        ok: true,
        token: token,
        username: username
      });
    }

    // 2. LOGOUT ADMIN
    if (action === "logout") {
      invalidateAdminToken_(body.token);
      return jsonResponse_({ ok: true });
    }

    // ========================================================================
    // SEMUA AKSI DI BAWAH INI WAJIB MEMILIKI TOKEN SESI ADMIN YANG VALID
    // ========================================================================
    var adminUser = validateAdminToken_(body.token);
    if (!adminUser) {
      return jsonResponse_({
        ok: false,
        unauthorized: true,
        error: "Sesi admin tidak valid atau telah berakhir. Silakan login kembali."
      });
    }

    // 3. AMBIL DATA LENGKAP ADMIN (termasuk produk tersembunyi)
    if (action === "getAdminData") {
      return jsonResponse_({
        ok: true,
        username: adminUser,
        settings: getSettingsMap_(),
        products: getProductsList_(true)
      });
    }

    // 4. UNGGAH FOTO KE GOOGLE DRIVE
    if (action === "uploadImage") {
      var uploaded = uploadImageToDrive_(body.base64, body.mimeType, body.fileName);
      return jsonResponse_({
        ok: true,
        url: uploaded.url,
        fileId: uploaded.fileId
      });
    }

    // 5. TAMBAH PRODUK BARU
    if (action === "createProduct") {
      var validNew = validateProductInput_(body.product || {});
      var ssCreate = getSpreadsheet_();
      var sheetCreate = ssCreate.getSheetByName(SHEET_NAMES.PRODUK);
      var newId = "AZT-" + Date.now() + "-" + Math.floor(100 + Math.random() * 900);
      var nowIso = new Date().toISOString();

      sheetCreate.appendRow([
        newId,
        validNew.nama,
        validNew.harga_asli,
        validNew.harga_diskon,
        validNew.foto_1,
        validNew.foto_2,
        validNew.foto_3,
        validNew.deskripsi,
        validNew.kategori,
        validNew.status,
        nowIso,
        nowIso
      ]);

      return jsonResponse_({
        ok: true,
        id: newId,
        message: "Produk berhasil ditambahkan."
      });
    }

    // 6. EDIT PRODUK (HAPUS GAMBAR LAMA DI DRIVE JIKA DIGANTI / DIHAPUS)
    if (action === "updateProduct") {
      var prodPayload = body.product || {};
      var targetId = String(prodPayload.id || "").trim();
      if (!targetId) {
        return jsonResponse_({ ok: false, error: "ID produk tidak ditemukan." });
      }

      var validEdit = validateProductInput_(prodPayload);
      var ssEdit = getSpreadsheet_();
      var sheetEdit = ssEdit.getSheetByName(SHEET_NAMES.PRODUK);
      var rowsEdit = sheetEdit.getDataRange().getValues();
      var foundRowIndex = -1;

      for (var i = 1; i < rowsEdit.length; i++) {
        if (String(rowsEdit[i][0]).trim() === targetId) {
          foundRowIndex = i + 1; // 1-based index di Google Sheets
          break;
        }
      }

      if (foundRowIndex === -1) {
        return jsonResponse_({ ok: false, error: "Produk dengan ID tersebut tidak ditemukan di database." });
      }

      var existingRow = rowsEdit[foundRowIndex - 1];
      var oldImageUrls = [
        String(existingRow[4] || "").trim(),
        String(existingRow[5] || "").trim(),
        String(existingRow[6] || "").trim()
      ];

      // Kumpulkan File ID gambar baru agar file yang masih dipakai tidak ikut terhapus
      var newFileIdsMap = {};
      var newImageUrls = [validEdit.foto_1, validEdit.foto_2, validEdit.foto_3];
      for (var n = 0; n < newImageUrls.length; n++) {
        var newFid = extractDriveFileIdFromUrl_(newImageUrls[n]);
        if (newFid) {
          newFileIdsMap[newFid] = true;
        }
      }

      // Filter hanya URL gambar lama yang berbeda / sudah diganti dengan gambar baru atau dikosongkan
      var replacedImageUrls = [];
      for (var o = 0; o < oldImageUrls.length; o++) {
        var oldUrl = oldImageUrls[o];
        if (!oldUrl) continue;
        var oldFid = extractDriveFileIdFromUrl_(oldUrl);
        if (oldFid) {
          if (!newFileIdsMap[oldFid]) {
            replacedImageUrls.push(oldUrl);
          }
        }
      }

      var originalCreatedAt = String(existingRow[10] || new Date().toISOString());
      var updatedIso = new Date().toISOString();

      sheetEdit.getRange(foundRowIndex, 1, 1, PRODUCT_HEADERS.length).setValues([[
        targetId,
        validEdit.nama,
        validEdit.harga_asli,
        validEdit.harga_diskon,
        validEdit.foto_1,
        validEdit.foto_2,
        validEdit.foto_3,
        validEdit.deskripsi,
        validEdit.kategori,
        validEdit.status,
        originalCreatedAt,
        updatedIso
      ]]);

      // Hapus file gambar lama yang diganti dari folder AKZITECH_Catalog_Images di Google Drive
      var deletedOldImagesCount = deleteProductImagesFromDrive_(replacedImageUrls);

      var updateMsg = deletedOldImagesCount > 0
        ? "Perubahan produk disimpan & " + deletedOldImagesCount + " file gambar lama di Drive berhasil dihapus."
        : "Perubahan produk berhasil disimpan.";

      return jsonResponse_({
        ok: true,
        deletedImages: deletedOldImagesCount,
        message: updateMsg
      });
    }

    // 7. HAPUS PRODUK (BESERTA GAMBAR DI FOLDER GOOGLE DRIVE AKZITECH_Catalog_Images)
    if (action === "deleteProduct") {
      var delId = String(body.id || "").trim();
      if (!delId) {
        return jsonResponse_({ ok: false, error: "ID produk yang akan dihapus tidak valid." });
      }

      var ssDel = getSpreadsheet_();
      var sheetDel = ssDel.getSheetByName(SHEET_NAMES.PRODUK);
      var rowsDel = sheetDel.getDataRange().getValues();
      var delRowIndex = -1;
      var productImageUrls = [];

      for (var d = 1; d < rowsDel.length; d++) {
        if (String(rowsDel[d][0]).trim() === delId) {
          delRowIndex = d + 1;
          // Kolom foto_1 (index 4), foto_2 (index 5), foto_3 (index 6)
          productImageUrls = [
            String(rowsDel[d][4] || "").trim(),
            String(rowsDel[d][5] || "").trim(),
            String(rowsDel[d][6] || "").trim()
          ];
          break;
        }
      }

      if (delRowIndex === -1) {
        return jsonResponse_({ ok: false, error: "Produk sudah dihapus atau tidak ditemukan." });
      }

      // Hapus file gambar produk dari folder AKZITECH_Catalog_Images di Google Drive
      var deletedImagesCount = deleteProductImagesFromDrive_(productImageUrls);

      // Hapus baris produk dari spreadsheet
      sheetDel.deleteRow(delRowIndex);

      var msg = deletedImagesCount > 0
        ? "Produk beserta " + deletedImagesCount + " file gambar di Drive berhasil dihapus."
        : "Produk berhasil dihapus permanen.";

      return jsonResponse_({
        ok: true,
        deletedImages: deletedImagesCount,
        message: msg
      });
    }

    // 8. SIMPAN PENGATURAN TOKO & BANNER
    if (action === "updateSettings") {
      var incomingSettings = body.settings || {};
      var ssSet = getSpreadsheet_();
      var sheetSet = ssSet.getSheetByName(SHEET_NAMES.PENGATURAN);
      var rowsSet = sheetSet.getDataRange().getValues();

      // Validasi nomor WhatsApp (hanya angka, minimal 8 digit)
      if (incomingSettings.whatsapp_number !== undefined) {
        var waClean = String(incomingSettings.whatsapp_number).replace(/[^0-9]/g, "");
        if (waClean.length < 8 || waClean.length > 16) {
          return jsonResponse_({ ok: false, error: "Nomor WhatsApp harus format internasional tanpa tanda + (contoh: 6281234567890)." });
        }
        incomingSettings.whatsapp_number = waClean;
      }

      var keyRowMap = {};
      for (var s = 1; s < rowsSet.length; s++) {
        var kName = String(rowsSet[s][0] || "").trim();
        if (kName) keyRowMap[kName] = s + 1;
      }

      var allowedKeys = SETTING_DEFAULTS.map(function (item) { return item[0]; });
      for (var idx = 0; idx < allowedKeys.length; idx++) {
        var key = allowedKeys[idx];
        if (incomingSettings[key] !== undefined) {
          var valStr = String(incomingSettings[key]).trim();
          if (keyRowMap[key]) {
            sheetSet.getRange(keyRowMap[key], 2).setValue(valStr);
          } else {
            sheetSet.appendRow([key, valStr]);
          }
        }
      }

      return jsonResponse_({
        ok: true,
        message: "Pengaturan katalog berhasil diperbarui."
      });
    }

    // 9. GANTI PASSWORD ADMIN
    if (action === "changeAdminPassword") {
      var oldPassword = String(body.oldPassword || "");
      var newPassword = String(body.newPassword || "");
      if (newPassword.length < 8) {
        return jsonResponse_({ ok: false, error: "Password baru minimal 8 karakter." });
      }
      if (!verifyAdminCredentials_(adminUser, oldPassword)) {
        return jsonResponse_({ ok: false, error: "Password lama tidak sesuai." });
      }

      var ssAdm = getSpreadsheet_();
      var sheetAdm = ssAdm.getSheetByName(SHEET_NAMES.ADMIN);
      var rowsAdm = sheetAdm.getDataRange().getValues();

      for (var a = 1; a < rowsAdm.length; a++) {
        if (String(rowsAdm[a][0]).trim() === adminUser) {
          var newSalt = Utilities.getUuid();
          var newHash = sha256Hex_(newSalt + ":" + newPassword);
          sheetAdm.getRange(a + 1, 2, 1, 3).setValues([[newHash, newSalt, new Date().toISOString()]]);
          return jsonResponse_({
            ok: true,
            message: "Password administrator berhasil diperbarui."
          });
        }
      }
      return jsonResponse_({ ok: false, error: "Akun admin tidak ditemukan." });
    }

    return jsonResponse_({ ok: false, error: "Aksi POST tidak dikenali." });
  } catch (err) {
    console.error("doPost Error:", err);
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : "Terjadi kesalahan pada server."
    });
  }
}
