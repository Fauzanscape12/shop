# 📋 PANDUAN PENGGUNA EXTENSION - VERSI DOM ONLY

## 🎯 FUNGSI UTAMA:

Extension ini untuk **analisis produk Shopee** dari halaman search/category.

### **Apa yang Bisa Dilakukan:**
- ✅ Scrape produk dari halaman search/category Shopee
- ✅ Lihat total item, total penjualan, total pendapatan
- ✅ Lihat detail per produk (harga, rating, lokasi, sales)
- ✅ Estimasi penjualan per bulan
- ✅ Deteksi produk beriklan vs organik
- ✅ Lihat tren produk (up/down/stable)

### **Apa yang TIDAK Bisa (Keterbatasan Shopee):**
- ❌ Review count (tidak ditampilkan Shopee di halaman search)
- ❌ Posting date (tidak ditampilkan Shopee di halaman search)
- ❌ Shop name (tidak ditampilkan Shopee di halaman search)

---

## 🚀 CARA INSTALL:

### **1. Build Extension**
```bash
cd extension
npm install
npm run build
```

### **2. Load di Chrome**
1. Buka `chrome://extensions/`
2. Enable **Developer Mode** (toggle pojok kanan atas)
3. Klik **Load unpacked**
4. Pilih folder: `extension/build/chrome-mv3-prod/`

### **3. Verify**
- Extension "ShopeeMax Analytics" muncul
- Status: **Enabled**

---

## 📖 CARA PAKAI:

### **Step 1: Buka Halaman Shopee**

**URL yang Support:**
```
✅ https://shopee.co.id/search?keyword=sepatu pria
✅ https://shopee.co.id/Sepatu-Pria-cat.11042985?page=0&sortBy=sales
✅ https://shopee.co.id/all_categories
❌ https://shopee.co.id/product/... (gunakan ProductAnalysis.tsx untuk ini)
```

### **Step 2: Tunggu Widget Muncul**
- Widget muncul otomatis setelah 4-5 detik
- Scroll sedikit jika perlu

### **Step 3: Lihat Summary Metrics**
```
┌─────────────────────────────────────────┐
│ 📊 ShopeeMax Analytics                   │
├─────────────────────────────────────────┤
│ 📦 Total Item:    15 produk             │
│ 🛒 Total Sales:   150,000+             │
│ 💰 Total Revenue: Rp 800,000,000+      │
│ 📊 Avg Omset:     Rp 2,000,000          │
│ 📈 Trend:         +15.5%                 │
└─────────────────────────────────────────┘
```

### **Step 4: Lihat Detail Produk**
Klik tombol **"📋 Detail Lengkap"** untuk melihat:
- Nama produk
- Status iklan (IKLAN/Organik)
- Ulasan (**N/A** - keterbatasan Shopee)
- Lokasi toko
- Diposting (**N/A** - keterbatasan Shopee)
- Rating (⭐)
- Harga
- Total sales
- **Sales per bulan** (estimasi)
- Trend percentage

---

## 📊 DATA YANG DI-EXTRACT:

### **✅ Tersedia (Akurat):**
| Field | Contoh | Sumber |
|-------|--------|--------|
| Title | "Kaos Kaki Sport..." | DOM |
| Price | Rp 5.460 | DOM |
| Sold | 4,810 | DOM |
| Rating | 4.8 ⭐ | DOM |
| Location | "Kab. Bandung" | DOM (cleaned) |
| Image | URL gambar | DOM |
| Ad Status | Iklan/Organik | DOM (accurate) |
| Sales/Bulan | ±480 | Calculation |

### **❌ N/A (Keterbatasan Shopee):**
| Field | Status | Alasan |
|-------|--------|--------|
| Review Count | N/A | Tidak ada di halaman search |
| Posting Date | N/A | Tidak ada di halaman search |
| Shop Name | N/A | Tidak ada di halaman search |

---

## 🔧 TROUBLESHOOTING:

### **Widget Tidak Muncul?**
1. Cek URL harus `/search?keyword=` atau `/cat.`
2. Refresh halaman (Ctrl+R)
3. Reload extension
4. Tunggu 4-5 detik (DOM butuh waktu load)

### **Produk "Tidak Terdeteksi"?**
1. Scroll ke bawah untuk load produk
2. Refresh halaman
3. Cek Console (F12) untuk error

### **Data Kosong/0?**
1. Pastikan sudah scroll ke bawah
2. Tunggu produk ter-load semua
3. Cek apakah Shopee mengubah struktur DOM

---

## 💾 FITUR TAMBAHAN:

### **1. Simpan ke History**
- Klik **"💾 Simpan ke Dashboard"**
- Data disimpan di localStorage
- Bisa dilihat di **"View History"**

### **2. Export CSV**
- Klik **"📥 Export CSV"**
- Data di-export ke file .csv
- Bisa dibuka di Excel

### **3. View History**
- Klik **"📜 View History"**
- Lihat semua pencarian tersimpan
- Bandingkan data antar keyword

---

## ⚙️ SETTINGS:

### **Scrape Delay:** 4 detik
- Waktu tunggu untuk DOM load
- Bisa diubah di `SearchPageAnalytics.tsx` line ~2349

### **Max Products:** Unlimited
- Tidak ada batas max
- Semua produk di halaman akan di-scrape

### **Auto-Update:** On
- Widget otomatis update saat scroll
- Menggunakan MutationObserver

---

## 📈 SALES PER BULAN (ESTIMASI):

```javascript
salesPerMonth = Math.round(sold * monthlyRate)

Rate:
- sold > 1000 → 10% per bulan
- sold < 1000 → 20% per bulan
```

**Contoh:**
- Total sold: 5,000 → Sales/bulan: ±500
- Total sold: 200 → Sales/bulan: ±40

*Estimasi kasar, untuk analisis lebih*

---

## ⚠️ LIMITATIONS:

1. **Review Count** - Tidak tersedia di halaman search Shopee
2. **Posting Date** - Tidak tersedia di halaman search Shopee
3. **Shop Name** - Tidak tersedia di halaman search Shopee
4. **API Interception** - Tidak aktif (mode DOM only)

*Untuk data lengkap, perlu klik produk satu per satu atau gunakan API (ribet)*

---

## 🎯 TIPS:

1. **Scroll Slowly** - Biar semua produk ter-load
2. **Compare Keywords** - Cek beberapa kata kunci berbeda
3. **Export Data** - Simpan untuk analisis lebih lanjut
4. **Check Trend** - Produk dengan tren positif = potensial

---

## 📞 SUPPORT:

Jika ada masalah:
1. Cek Console (F12) untuk error
2. Lihat file `STATUS_TERKINI.md` untuk update
3. Lihat file `TROUBLESHOOTING.md` untuk solusi

---

**Version:** DOM Only Mode (No API)
**Last Update:** Maret 2025
**Status:** Working ✅
