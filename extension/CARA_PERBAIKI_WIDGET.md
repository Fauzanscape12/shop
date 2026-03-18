# Cara Memperbaiki Widget yang Tidak Muncul

## Masalah yang Diperbaiki ✅

**BUG DITEMUKAN:** Di file `SearchPageAnalytics.tsx:2341` ada fungsi `submitToBackend` yang tidak didefinisikan. Ini sudah diperbaiki.

## Langkah-langkah untuk Menggunakan Extension yang Sudah Diperbaiki

### 1. Rebuild Extension (SUDAH SELESAI)

Extension sudah berhasil di-build:
```
✅ Build selesai dalam 14.3 detik
```

### 2. Reload Extension di Browser

**Chrome/Brave/Edge:**
1. Buka `chrome://extensions/`
2. Cari "ShopeeMax Analytics"
3. Klik tombol **Refresh** 🔄 (atau hapus dan install ulang)

**Cara Install Ulang:**
1. Buka `chrome://extensions/`
2. Aktifkan **Developer mode** (pojok kanan atas)
3. Klik **Load unpacked**
4. Pilih folder: `D:\PROject\shopee-intelligence-platform\extension\build\chrome-mv3-prod`

### 3. Test Widget

1. Buka Shopee: `https://shopee.co.id`
2. Cari produk: `https://shopee.co.id/search?keyword=iphone`
3. Tunggu **4-5 detik** (widget perlu waktu untuk scrape data)
4. Widget harusnya muncul di:
   - Setelah iklan (jika ada)
   - Awal daftar produk
   - Posisi fixed (pojok kanan atas)

### 4. Debug jika Masih Tidak Muncul

Buka Console (F12) dan cek:

**A. Cek Extension Berjalan:**
```javascript
// Harus ada log seperti:
[ShopeeMax] 🔌 DOM-only mode initialized
[ShopeeMax] ✅ Ready to scrape products from DOM
```

**B. Cek Data Scraping:**
```javascript
// Harus ada log seperti:
[ShopeeMax] 🤖 Starting Smart Product Detection...
[ShopeeMax] 🔍 Found XX product candidates
[ShopeeMax] ✅ Successfully scraped XX products from DOM
```

**C. Cek Widget Injection:**
```javascript
// Harus ada log seperti:
[ShopeeMax] ✅ Widget injected successfully!
```

### 5. Masalah Umum & Solusi

| Masalah | Solusi |
|---------|--------|
| Widget tidak muncul sama sekali | Reload halaman, pastikan extension aktif |
| Widget muncul tapi kosong (0 produk) | Scroll ke bawah dulu, lalu refresh |
| Error di console | Screenshot error dan kirim |
| Selector Shopee berubah | Jalankan script debug di bawah |

### 6. Script Debug Manual

Jika widget masih tidak muncul, jalankan script ini di Console:

```javascript
// Cek apakah extension berjalan
console.log('[Debug] Extension check:', {
  hasShopeeMax: typeof window !== 'undefined',
  url: window.location.href,
  readyState: document.readyState
});

// Cek produk di DOM
const products = document.querySelectorAll('[data-sqe="item"], .shopee-search-item-result__item, .col-xs-2-4');
console.log('[Debug] Products found:', products.length);

// Cek widget
const widget = document.getElementById('shopeemax-search-widget');
console.log('[Debug] Widget exists:', !!widget);

// Force scrape (jika extension berjalan)
if (typeof window !== 'undefined' && window.scrapeProductsFromDOM) {
  const data = window.scrapeProductsFromDOM();
  console.log('[Debug] Scraped data:', data);
}
```

## Log Perbaikan

**Perbaikan Terakhir:** 2025-03-18
- ✅ Memperbaiki fungsi `submitToBackend` yang tidak didefinisikan
- ✅ Mengganti dengan `saveToStorage` yang sudah ada
- ✅ Menambahkan `onViewHistory` yang kurang
- ✅ Rebuild extension berhasil

## File yang Diubah

```
extension/contents/SearchPageAnalytics.tsx:2341-2343
```

**Sebelum:**
```typescript
onSaveData={async () => {
  const success = await submitToBackend(keyword, products, summary);
  if (success) setSaved(true);
}}
```

**Sesudah:**
```typescript
onSaveData={() => {
  const success = saveToStorage(keyword, products, summary);
  if (success) setSaved(true);
}}
onViewHistory={() => setShowHistory(true)}  // Ditambahkan
```

## Butuh Bantuan Lebih Lanjut?

Jika masih tidak muncul setelah mengikuti langkah di atas:
1. Buka halaman Shopee
2. Buka Console (F12)
3. Screenshot semua log yang ada
4. Kirim screenshot dan info error yang muncul
