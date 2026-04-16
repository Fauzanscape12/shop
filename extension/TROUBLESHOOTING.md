# 🔧 Panduan Troubleshooting Extension ShopeeMax

## Masalah: Judul Tidak Akurat & Rating 0

### 📋 Langkah Diagnostik

#### 1. **Reload Extension**
```
1. Buka brave://extensions/ atau chrome://extensions/
2. Cari "ShopeeMax" extension
3. Klik icon Reload 🔄
4. Refresh halaman Shopee
```

#### 2. **Gunakan Debug Script**

Script debugging tersedia di: `extension/debug-api-data.tsx`

**Cara pakai:**
```javascript
// 1. Buka halaman Shopee (https://shopee.co.id/search?keyword=kabel data)
// 2. Buka Console (F12)
// 3. Copy-paste seluruh isi debug-api-data.tsx
// 4. Tekan Enter
// 5. Scroll ke bawah halaman untuk trigger API call
// 6. Lihat output debugging
```

**Output yang diharapkan:**
```
✅ API Response detected!
📊 Response structure: { hasData: true, hasItems: true, totalItems: 50 }

📋 SAMPLE PRODUCTS (First 3):
Product 1:
  ID: 11742044646
  Shop ID: 519486331
  Name: Kabel Data Fast Charger 1 Meter Micro Usb / Type C - Original
  Shop Name: TECHNOLOGY17
  Rating: 4.582109352790676
  Sold: 100000
  ✅ All fields present
```

#### 3. **Cek Console Logs Extension**

Buka Console (F12) saat extension berjalan, cari logs:

**✅ Logs Normal:**
```
[ShopeeMax] 🎯 API Response captured!
[ShopeeMax] 📦 Product 1: {
  title: "Kabel Data Fast Charger 1 Meter...",
  shopName: "TECHNOLOGY17",
  rating: 4.582109352790676,
  ratingSource: "item_rating.rating_star",
  sold: 100000,
  price: 5294
}
[ShopeeMax] ✅ API extraction complete: 50 non-ad products
```

**⚠️ Masalah Ditemukan:**
```
[ShopeeMax] ⚠️ DATA QUALITY ISSUES DETECTED:
   - Missing shop name: 15/50
   - Zero rating: 8/50
   - Short title: 5/50
```

**❌ API Gagal:**
```
[ShopeeMax] ⚠️ No API products captured
[ShopeeMax] 💡 Try: Scroll down more, refresh page
[ShopeeMax] ⚠️ No API data available, falling back to DOM parsing
```

---

## 🔍 Analisis Masalah

### Masalah 1: Judul Tidak Akurat

**Kemungkinan Penyebab:**

A. **Truncation di Title**
```
❌ Problem: Title dipotong di 100 karakter
✅ Solution: Cek apakah title asli > 100 karakter
```

B. **Missing Title Field**
```
❌ Problem: apiProduct.name kosong/null
✅ Solution: Fallback ke apiProduct.title atau construct manual
```

C. **DOM Parsing Fallback**
```
❌ Problem: API gagal, pakai DOM (kurang akurat)
✅ Solution: Perbaiki network interception
```

**Diagnosa:**
```javascript
// Cek di console
console.log('[DEBUG] Raw API Product:', capturedAPIProducts[0]);
// Lihat apakah field 'name' ada dan lengkap
```

### Masalah 2: Rating 0

**Kemungkinan Penyebab:**

A. **Rating Memang 0 (Baru)**
```
✅ Normal: Produk baru memang belum punya rating
```

B. **Field rating_star Missing**
```
❌ Problem: item_rating.rating_star tidak ada
✅ Solution: Cek struktur response API
```

C. **Wrong Data Path**
```
❌ Problem: Shopee mengubah struktur API
✅ Solution: Update path ke rating field
```

**Diagnosa:**
```javascript
// Cek struktur rating
console.log('[DEBUG] Rating structure:', capturedAPIProducts[0].item_rating);
// Harusnya: { rating_star: 4.58, rating_count: [...] }
```

---

## 🛠️ Solution Berdasarkan Masalah

### Solution A: Jika API Response Berubah

**Symptom:**
- Debug script menampilkan struktur berbeda
- Field `name`, `shop_name`, `rating_star` tidak ditemukan

**Fix:**
1. Jalankan debug script
2. Lihat struktur response yang baru
3. Update `SearchPageAnalytics.tsx` line ~194-280 (network interception)
4. Update `SearchPageAnalytics.tsx` line ~295-380 (product conversion)

### Solution B: Jika Network Interception Gagal

**Symptom:**
- Console menampilkan "No API products captured"
- Extension menggunakan DOM fallback

**Fix:**
1. Pastikan scroll ke bawah untuk trigger API
2. Cek apakah Shopee memblokir (lihat network tab di F12)
3. Update URL matching pattern di line ~200
4. Tambahkan delay lebih panjang untuk initial load

### Solution C: Jika Data Parsing Salah

**Symptom:**
- API response ada (di debug script)
- Tapi extension menampilkan data salah

**Fix:**
1. Bandingkan output debug script dengan extension logs
2. Cek function `convertAPIProductToProductData` (line ~295)
3. Tambahkan console.log untuk melihat data mentah vs hasil conversion
4. Perbaiki field mapping yang salah

---

## 📊 Checklist Diagnosa

Sebelum report issue, cek:

- [ ] Extension sudah di-reload
- [ ] Halaman Shopee sudah di-refresh
- [ ] Sudah scroll ke bawah (minimal 2-3x)
- [ ] Debug script sudah dijalankan
- [ ] Console logs sudah dicapture (screenshot)
- [ ] Network tab di F12 sudah dicek (ada request ke /api/v4/search?)
- [ ] Data di network.txt sudah dicek (format sama?)

---

## 🚀 Quick Test

Setelah perbaikan, test dengan:

1. **Buka:** https://shopee.co.id/search?keyword=kabel data
2. **Scroll:** Ke bawah sampai semua produk muncul
3. **Buka:** Console (F12)
4. **Cari:** Logs dengan prefix `[ShopeeMax]`
5. **Verifikasi:**
   - ✅ Shop name tidak "Unknown Shop"
   - ✅ Rating tidak 0 (kecuali produk baru)
   - ✅ Judul lengkap (> 10 karakter)
   - ✅ Data source: "api" (bukan "dom")

---

## 📝 Contoh Output yang Benar

```
[ShopeeMax] 🔄 Starting HYBRID scraping...
[ShopeeMax] 🎯 Using API data: 50 raw products
[ShopeeMax] 📦 Product 1: {
  id: "api-11742044646-519486331",
  title: "Kabel Data Fast Charger 1 Meter Micro Usb / Type C - Original",
  titleLength: 63,
  shopName: "TECHNOLOGY17",
  rating: 4.582109352790676,
  ratingSource: "item_rating.rating_star",
  sold: 100000,
  price: 5294
}
[ShopeeMax] ✅ API extraction complete: 50 non-ad products
[ShopeeMax] 📈 Summary: {
  totalItems: 50,
  totalSales: 1500000,
  totalRevenue: 7500000000,
  dataSource: "api"
}
```

---

## 💾 Export Data untuk Debugging

Jika perlu report issue, export data:

```javascript
// Jalankan di console setelah extension selesai scrape
const products = capturedAPIProducts;
console.log('EXPORTED DATA:', JSON.stringify(products, null, 2));
// Copy output dan attach ke issue report
```
