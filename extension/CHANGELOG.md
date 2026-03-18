# 📝 CHANGELOG - SHOPEEMAX EXTENSION

## Version 2.0 - MARET 2025 (DOM Only Mode)

### **Perubahan Besar:**

**❌ Dihapus:**
- API Interception (network fetch/xhr override)
- Hybrid scraping (API + DOM)
- Early network interception di document_start
- Variable `capturedAPIProducts`
- Function `setupNetworkInterception()`
- Function `convertAPIProductToProductData()`
- Interface `ShopeeAPIProduct`

**✅ Ditambahkan:**
- **DOM Only mode** - Simple dan reliable
- **Sales Per Bulan** - Field baru (estimasi dari sold)
- **Improved location cleaning** - Hapus "3-11 Hari" dll
- **Improved ad detection** - Lebih akurat, tidak asal detect
- **Better error handling** - Log lebih jelas
- **New table column** - "/Bulan" untuk sales per month

### **Field Data (Update):**

| Field | Status | Notes |
|-------|--------|-------|
| Title | ✅ | Bersih dari harga/rating |
| Price | ✅ | Format IDR |
| Sold | ✅ | Total historical |
| Rating | ✅ | 1-5 stars |
| Image | ✅ | Shopee CDN |
| Location | ✅ | Clean format |
| Ad Status | ✅ | Accurate detection |
| **Sales/Bulan** | ✅ **NEW** | Estimated monthly sales |
| Review Count | ❌ | N/A (keterbatasan Shopee) |
| Posting Date | ❌ | N/A (keterbatasan Shopee) |
| Shop Name | ❌ | N/A (keterbatasan Shopee) |

---

### **Bug Fixes:**

1. ✅ **Selector tidak menemukan produk**
   - Problem: `[class*="shopee-search-item"]` tidak work
   - Fix: Gunakan `[data-sqe="item"]` (selector resmi Shopee)

2. ✅ **Lokasi kotor**
   - Problem: "3-11 HariKab. Tangerang"
   - Fix: Pattern penghapusan estimasi pengiriman

3. ✅ **Semua produk terdeteksi iklan**
   - Problem: Keyword "Ad"/"Iklan" terlalu sensitive
   - Fix: Cek badge kecil + selector spesifik

4. ✅ **Review count 0**
   - Problem: Pattern tidak match format Shopee
   - Acceptance: Tidak ada di halaman search (N/A)

5. ✅ **Widget muncul tapi data kosong**
   - Problem: Filter iklan menghapus semua produk
   - Fix: Jangan filter iklan, tampilkan semua

---

### **Improvements:**

1. **More Robust Scraping**
   - Timeout 4 detik (dari 3 detik)
   - Better error messages
   - Detailed logging

2. **Better UI**
   - New column: "/Bulan" (sales per month)
   - Cleaner table layout
   - Better status badges

3. **Better Code Quality**
   - Removed complex API interception
   - Simpler DOM only logic
   - Easier to maintain

---

## Version 1.0 - Sebelumnya (Hybrid Mode)

### **Fitur:**
- API Interception (fetch + XHR override)
- Hybrid scraping (API + DOM fallback)
- Early network interception di document_start
- Convert API product to ProductData

### **Masalah:**
- ❌ Network interception tidak stabil
- ❌ Shopee sering mengubah struktur API
- ❌ Susah maintenance
- ❌ Code kompleks

---

## Migration Guide:

### **Dari v1.0 ke v2.0:**

1. **Jangan pakai API lagi**
   - API interception sudah dihapus
   - Gunakan DOM only

2. **Accept limitations**
   - Review count = N/A
   - Posting date = N/A
   - Shop name = N/A atau gunakan lokasi

3. **Update ekspetasi**
   - Data yang tersedia terbatas
   - Shopee tidak menampilkan semua info di halaman search

---

## Known Issues:

### **Keterbatasan (Tidak Bisa Diperbaiki):**

1. **Review Count**
   - Shopee TIDAK menampilkan di halaman search
   - Hanya ada di halaman detail produk
   - Solusi: Tampilkan "N/A"

2. **Posting Date**
   - Shopee TIDAK menampilkan di halaman search
   - Hanya ada di halaman detail produk
   - Solusi: Tampilkan "N/A"

3. **Shop Name**
   - Shopee TIDAK menampilkan di halaman search
   - Hanya ada di halaman detail produk
   - Solusi: Tampilkan lokasi toko sebagai alternatif

---

## Future Plans:

### **Priority 1: Stabilisasi**
- ✅ DOM scraping sudah stabil
- ✅ Deteksi iklan akurat
- ✅ Lokasi bersih

### **Priority 2: Improvements**
- 🔄 Export to Excel
- 🔄 More filters/sorting
- 🔄 Chart visualization
- 🔄 Compare keywords

### **Priority 3: Nice to Have**
- 📌 Price history
- 📌 Track competitors
- 📌 Auto-save data
- 📌 Email reports

---

## Technical Notes:

### **Architecture:**
```
Shopee Search Page → DOM Scraping → Product Data → Widget UI
                                  ↓
                            Summary Metrics
                                  ↓
                            Detail Table
```

### **Key Files:**
- `contents/SearchPageAnalytics.tsx` - Main widget (search/category)
- `contents/ProductAnalysis.tsx` - Detail produk widget
- `package.json` - Dependencies
- `plasmo.config.ts` - Plasmo config

### **Build Command:**
```bash
npm run build
```

### **Output:**
- `build/chrome-mv3-prod/` - Production build
- `build/chrome-mv3-dev/` - Development build

---

## Documentation:

- **STATUS_TERKINI.md** - Status terbaru & keterbatasan
- **PANDUAN_PENGGUNA.md** - Panduan lengkap penggunaan
- **TROUBLESHOOTING.md** - Solusi masalah umum
- **CHANGELOG.md** - Ini (riwayat perubahan)

---

**Last Updated:** Maret 2025
**Current Version:** 2.0 (DOM Only)
**Mode:** Stable ✅
