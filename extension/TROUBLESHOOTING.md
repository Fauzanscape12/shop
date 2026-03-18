# 🔧 Panduan Troubleshooting Extension ShopeeMax

## 📋 STATUS TERKINI (MARET 2025):

### **Mode:** DOM Only (No API Interception)
### **Status:** Working ✅
### **Keterbatasan:** Review count, posting date, shop name tidak tersedia di halaman search

---

## 🚨 MASALAH UMUM & SOLUSI:

### **Problem 1: Widget Tidak Muncul**

**Symptoms:**
- Widget tidak muncul di halaman Shopee
- Halaman hanya menampilkan produk Shopee saja

**Solutions:**
1. **Cek URL** - Harus `/search?keyword=` atau `/cat.`
   ```
   ✅ https://shopee.co.id/search?keyword=sepatu
   ✅ https://shopee.co.id/Sepatu-Pria-cat.11042985
   ❌ https://shopee.co.id/product/... (gunakan ProductAnalysis.tsx)
   ```

2. **Reload Extension**
   ```
   chrome://extensions/ → ShopeeMax → Klik 🔄
   ```

3. **Refresh Halaman**
   ```
   Tekan F5 atau Ctrl+R
   ```

4. **Tunggu 4-5 Detik**
   - DOM butuh waktu untuk load
   - Widget muncul otomatis

5. **Scroll Sedikit**
   - Kadang perlu scroll ke bawah
   - Widget akan muncul setelah iklan

---

### **Problem 2: "Tidak Ada Produk Terdeteksi"**

**Symptoms:**
- Widget muncul tapi tulis "Tidak ada produk terdeteksi"
- Console menunjukkan produk ter-scrape tapi widget kosong

**Solutions:**
1. **Cek Console (F12)**
   ```
   Harusnya ada log:
   [ShopeeMax] ✅ Using selector "[data-sqe="item"]": XX valid items
   [ShopeeMax] ✅ Successfully scraped XX products from DOM
   ```

2. **Jika "0 candidates found":**
   - Scroll ke bawah untuk load produk
   - Refresh halaman
   - Cek apakah Shopee mengubah struktur DOM

---

### **Problem 3: Review Count & Posting Date "N/A"**

**Status:** **NORMAL - Bukan Bug!**

**Penjelasan:**
```
⚠️ Review Count: N/A
   Alasan: Shopee TIDAK menampilkan review count di halaman search/category
   Lokasi: Hanya ada di halaman detail produk

⚠️ Posting Date: N/A
   Alasan: Shopee TIDAK menampilkan tanggal posting di halaman search/category
   Lokasi: Hanya ada di halaman detail produk

⚠️ Shop Name: Unknown Shop
   Alasan: Shopee TIDAK menampilkan shop name di halaman search/category
   Lokasi: Hanya ada di halaman detail produk
```

**Ini adalah keterbatasan data dari Shopee, bukan bug extension.**

**Untuk mendapatkan data lengkap:**
- Klik produk satu per satu (tidak praktis)
- Atau gunakan API interception (kompleks, mudah diblokir Shopee)

---

### **Problem 4: Lokasi Tidak Bersih**

**Symptoms:**
```
"3-11 HariKab. Tangerang" → Kotor
```

**Sudah Diperbaiki! ✅**
- Sekarang location cleaner akan menghapus "3-11 Hari"
- Output: "Kab. Tangerang"

**Jika masih kotor:**
- Refresh halaman
- Report pattern yang masih kotor

---

### **Problem 5: Semua Produk Terdeteksi Iklan**

**Symptoms:**
- Status semua produk: "IKLAN"
- Padahal sebagian organik

**Sudah Diperbaiki! ✅**
- Sekarang hanya produk dengan badge/signal iklan yang ditandai
- Cek `[data-sqe="ad"]` attribute
- Cek badge kecil (< 100px width)

**Jika masih salah:**
- Buka halaman produk Shopee
- Inspect element iklan yang sebenarnya
- Lihat pattern/signal yang dipakai Shopee

---

## 🔍 DIAGNOSA LANJUT:

### **Step 1: Cek Console Logs**

Buka Console (F12) dan cari log:

**✅ Logs Normal:**
```
[ShopeeMax] 🔌 DOM-only mode initialized
[ShopeeMax] 🔍 Testing selector "[data-sqe="item"]": 60 elements
[ShopeeMax] 📊 Filter result: 15 valid items
[ShopeeMax] ✅ Using selector "[data-sqe="item"]": 15 valid items
[ShopeeMax] 🔄 Starting DOM scraping...
[ShopeeMax] ✅ Successfully scraped 15 products from DOM
[ShopeeMax] 📈 Summary: { totalItems: 15, ... }
```

**❌ Logs Error:**
```
[ShopeeMax] ❌ No product candidates found
[ShopeeMax] ❌ CRITICAL: DOM scraping failed!
```

### **Step 2: Cek Data yang Tersedia**

Buka Console (F12) dan jalankan:

```javascript
// Cek produk yang ter-scrape
// (Jalankan setelah widget muncul)

// Cek table DOM
console.log('Produk:', document.querySelectorAll('[data-sqe="item"]'));

// Cek lokasi produk
document.querySelectorAll('[data-sqe="item"]')[0].textContent
```

### **Step 3: Debug Script**

Jika masih bermasalah, jalankan debug script:

**File:** `debug-product-details.js`
**Cara pakai:**
1. Buka halaman Shopee
2. Buka Console (F12)
3. Copy-paste isi debug script
4. Lihat output
5. Kirim output ke developer

---

## 📊 DATA YANG TERSEDIA (LIMITATIONS):

| Field | Status | Sumber | Catatan |
|-------|--------|--------|---------|
| **Title** | ✅ Available | DOM | Bersih dari harga/rating |
| **Price** | ✅ Available | DOM | Format IDR |
| **Sold** | ✅ Available | DOM | Historical total |
| **Rating** | ✅ Available | DOM | 1-5 bintang |
| **Image** | ✅ Available | DOM | URL Shopee CDN |
| **Link** | ✅ Available | DOM | URL produk |
| **Location** | ✅ Available | DOM | Kota/Kabupaten (cleaned) |
| **Ad Status** | ✅ Available | DOM | Iklan/Organik (accurate) |
| **Sales/Bulan** | ✅ Estimated | Calculation | Dari sold × rate |
| **Review** | ❌ N/A | - | **Tidak ada di halaman search** |
| **Posting Date** | ❌ N/A | - | **Tidak ada di halaman search** |
| **Shop Name** | ❌ N/A | - | **Tidak ada di halaman search** |

---

## 🛠️ SOLUTIONS (Jika Masalah Berlanjut):

### **Jika Produk Tidak Terdeteksi:**

1. **Cek Shopee Structure**
   - Shopee mungkin mengubah class/selector
   - Jalankan debug script
   - Cari selector baru

2. **Update Selector**
   - Edit `SearchPageAnalytics.tsx`
   - Cari bagian `findProductCandidates()`
   - Tambah selector baru

3. **Rebuild Extension**
   ```bash
   npm run build
   ```

### **Jika Format Data Berubah:**

1. **Ekspor Data Shopee**
   - Buka Network tab (F12)
   - Cari request ke `/api/v4/search`
   - Copy response JSON
   - Simpan ke `network.txt`

2. **Update Extraction Logic**
   - Sesuaikan dengan struktur baru
   - Test lagi

---

## 📋 CHECKLIST SEBELUM REPORT ISSUE:

- [ ] Extension sudah di-reload (chrome://extensions/)
- [ ] Halaman sudah di-refresh (F5)
- [ ] Sudah scroll ke bawah (2-3x)
- [ ] URL yang benar (/search?keyword= atau /cat.)
- [ ] Sudah tunggu 4-5 detik
- [ ] Console logs sudah dicek (F12)
- [ ] Debug script sudah dijalankan (jika perlu)
- [ ] Screenshot sudah diambil

---

## 💡 TIPS:

1. **Selalu gunakan URL yang benar**
   - Search page: `/search?keyword=xxx`
   - Category page: `/cat.11042985`

2. **Tunggu DOM load**
   - Minimal 4-5 detik setelah refresh
   - Scroll sedikit jika perlu

3. **Cek Console logs**
   - Banyak info debugging di console
   - Prefix: `[ShopeeMax]`

4. **Accept limitations**
   - Review count = N/A (keterbatasan Shopee)
   - Posting date = N/A (keterbatasan Shopee)
   - Shop name = Unknown/Lokasi (keterbatasan Shopee)

---

## 📞 SUPPORT:

Jika masalah tetap ada:
1. Baca `STATUS_TERKINI.md` untuk update terbaru
2. Baca `PANDUAN_PENGGUNA.md` untuk panduan lengkap
3. Jalankan debug script dan kirim output

---

**Version:** DOM Only Mode (No API)
**Last Update:** Maret 2025
**Status:** Working ✅

