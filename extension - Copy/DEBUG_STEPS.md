# 🔍 Debugging Guide: Shop Name & Title Issues

## 📋 Langkah Debugging

### STEP 1: Reload Extension
```
1. Buka: brave://extensions/ atau chrome://extensions/
2. Cari "ShopeeMax"
3. Klik tombol Reload 🔄
```

### STEP 2: Buka Halaman Shopee & Debug
```
1. Buka: https://shopee.co.id/search?keyword=kabel data
2. Tunggu widget ShopeeMax muncul
3. Buka Console (F12)
4. Paste script dari file: debug-live-extension.js
5. Lihat output
```

### STEP 3: Analisis Output

#### ✅ Jika Output Menunjukkan Data Benar:
```
✅ VALIDATION:
  Name match: ✅
  Shop match: ✅
  Rating match: ✅

🎉 SUCCESS! Data conversion is working correctly!
```

**Artinya:** Masalah ada di tampilan/widget, bukan di data extraction

#### ❌ Jika Output Menunjukkan Data Salah:
```
❌ VALIDATION:
  Name match: ❌
  Shop match: ❌
  Rating match: ❌

💡 Possible causes:
   - Name field is wrong or truncated
   - Shop name field is wrong or missing
   - Rating field is wrong or missing
```

**Artinya:** Masalah di data extraction/conversion logic

#### ⚠️ Jika "No API Products Captured":
```
❌ No API products captured!

💡 TROUBLESHOOTING:
1. Scroll ke bawah halaman untuk trigger API call
2. Refresh halaman (F5)
3. Cek Network tab (F12 → Network) untuk request ke /api/v4/search
```

**Artinya:** Network interception tidak bekerja

---

## 🎯 Common Issues & Solutions

### Issue 1: Shop Name "Unknown Shop"

**Kemungkinan Penyebab:**
A. Field `shop_name` tidak ada di API response
B. Extension mengambil dari DOM (fallback)
C. Struktur API berubah

**Cek Di Console:**
```javascript
// Jalankan di console
window.capturedAPIProducts[0].shop_name  // Apakah ada?
window.capturedAPIProducts[0].item_basic?.shop_name  // Cek item_basic
```

**Solusi:**
- Jika `shop_name` ada → Issue di conversion logic
- Jika `shop_name` undefined → Shopee mengubah API structure

### Issue 2: Title Terpotong/Salah

**Kemungkinan Penyebab:**
A. Title di-truncate di 100 karakter
B. Mengambil field yang salah (misal: `tier_variations[0].name`)
C. DOM parsing mengambil partial text

**Cek Di Console:**
```javascript
// Cek title asli
window.capturedAPIProducts[0].name
window.capturedAPIProducts[0].name?.length

// Cek apakah ada field title lain
Object.keys(window.capturedAPIProducts[0])
```

**Solusi:**
- Jika length < 10 → Field mungkin salah
- Jika length > 100 → Perlu extend limit
- Bandingkan dengan network.txt untuk field yang benar

### Issue 3: Rating 0

**Kemungkinan Penyebab:**
A. Produk baru memang belum ada rating
B. Field `item_rating.rating_star` tidak ada
C. Struktur rating berubah

**Cek Di Console:**
```javascript
// Cek rating structure
window.capturedAPIProducts[0].item_rating
window.capturedAPIProducts[0].item_rating?.rating_star

// Cek field lain mungkin?
window.capturedAPIProducts[0].rating_star
```

**Solusi:**
- Jika `rating_star` ada → Issue di extraction
- Jika `rating_star` undefined → Cari field baru yang menyimpan rating

---

## 📊 Checklist Debugging

Sebelum report issue, pastikan:

- [ ] Extension sudah di-reload
- [ ] Halaman sudah di-refresh
- [ ] Sudah scroll ke bawah (2-3x)
- [ ] Debug script sudah dijalankan
- [ ] Output console sudah dicapture (screenshot)
- [ ] `window.capturedAPIProducts` sudah dicek
- [ ] Dibandingkan dengan data di `network.txt`

---

## 📝 Report Format

Jika masalah tetap ada, report dengan format:

```
ISSUE: Shop name dan title salah

STEPS REPRODUCE:
1. Buka: [URL Shopee]
2. Scroll: [berapa kali]
3. Lihat widget: [apa yang tampil]

EXPECTED:
Shop: TECHNOLOGY17
Title: Kabel Data Fast Charger 1 Meter Micro Usb / Type C - Original
Rating: 4.58

ACTUAL:
Shop: [apa yang tampil di widget]
Title: [apa yang tampil di widget]
Rating: [apa yang tampil di widget]

DEBUG OUTPUT:
[Paste output dari debug-live-extension.js]

SCREENSHOT:
[Attach screenshot widget dan console]
```

---

## 🚀 Quick Fix Common Issues

### Fix 1: Jika DOM Fallback Terpakai
```javascript
// Di console, cek data source
// Jika "DOM" instead of "API", berarti API interception gagal

// Solution:
1. Refresh halaman
2. Scroll lebih pelan
3. Matikan ad blocker
4. Cek apakah Shopee memblokir (lihat Network tab)
```

### Fix 2: Jika Field Mapping Salah
```javascript
// Cek structure yang di-capture vs network.txt

// Di console:
console.log('Captured keys:', Object.keys(window.capturedAPIProducts[0]));
console.log('Expected keys: itemid, shopid, name, shop_name, item_rating, price, sold');

// Jika beda → Shopee mengubah API structure → Perlu update code
```

### Fix 3: Jika Conversion Logic Salah
```javascript
// Test manual conversion
const p = window.capturedAPIProducts[0];
const product = p.item_basic || p;

console.log('Manual extraction:');
console.log('  Name:', product.name);
console.log('  Shop:', product.shop_name);
console.log('  Rating:', product.item_rating?.rating_star);

// Bandingkan dengan yang tampil di widget
// Jika beda → Issue di convertAPIProductToProductData function
```

---

## 💎 Tips

1. **Selalu gunakan API data** (lebih akurat dari DOM)
2. **Bandingkan dengan network.txt** untuk reference struktur yang benar
3. **Cek Console logs** untuk warning/error
4. **Screenshot** widget dan console untuk bug report
5. **Test dengan keyword berbeda** untuk memastikan issue konsisten
