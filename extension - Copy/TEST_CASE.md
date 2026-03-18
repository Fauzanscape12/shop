# 🧪 Test Case: Title & Shop Name Cleaning

## 📋 Test Scenario

### URL Test:
```
https://shopee.co.id/Sepatu-Pria-cat.11042985?page=0&sortBy=sales
```

### Problem Example:

**❌ BEFORE (SALAH):**
```
Judul: ANDO Sandal Selop Cowok Karet Anti Selip GemoyRp94.900-27%Pilih Lokal4.91RB+ Terjual/ Bulan3-7 HariK
Shop: [Salah/Tidak Akurat]
```

**✅ AFTER (BENAR):**
```
Judul: ANDO Sandal Selop Cowok Karet Anti Selip Gemoy
Shop: [Nama Toko yang Benar]
```

---

## 🔧 Perbaikan yang Dilakukan

### 1. Title Cleaning (DOM Parsing)

**Pattern yang di-remove:**
- `Rp94.900` → Remove harga dan semua setelahnya
- `-27%` → Remove discount percentage
- `4.9` → Remove rating di akhir
- `RB+ Terjual` → Remove sales count
- `Terjual/ Bulan` → Remove "/Bulan" suffix
- `3-7 HariK`, `2-5 HariK` → Remove estimasi pengiriman
- `Pilih Lokal` → Remove location text
- `COD` → Remove payment method
- `Star+` → Remove star rating text

**Logic:**
```javascript
// 1. Split at "Rp"
rawTitle = rawTitle.substring(0, rawTitle.indexOf('Rp')).trim();

// 2. Remove price pattern
rawTitle = rawTitle.replace(/(\d{1,4}[\.\d{3}]*\d{3})/, '');

// 3. Remove unwanted suffixes
unwantedSuffixes.forEach(suffix => {
  if (rawTitle.endsWith(suffix)) {
    rawTitle = rawTitle.substring(0, rawTitle.length - suffix.length).trim();
  }
});
```

### 2. Shop Name Cleaning

**Pattern yang di-remove:**
- `Pilih Lokal` → Remove location selector
- `Dikirim Dari` → Remove shipping info
- `Official Store` → Keep only shop name
- `RB+` → Remove sales count
- `4.9` → Remove rating
- Numbers at end → Remove trailing numbers

### 3. API Data Cleaning

Meskipun API data biasanya bersih, tetap ditambahkan cleaning untuk:
- Remove "Rp" suffix jika ada di name
- Remove trailing ratings
- Remove sales count pattern
- Truncate ke max 100 chars

---

## 🚀 Testing Instructions

### STEP 1: Reload Extension
```
brave://extensions/ → ShopeeMax → Reload 🔄
```

### STEP 2: Buka Halaman Test
```
https://shopee.co.id/Sepatu-Pria-cat.11042985?page=0&sortBy=sales
```

### STEP 3: Tunggu Widget Muncul
- Scroll sedikit jika perlu
- Widget "📊 ShopeeMax Analytics" akan muncul

### STEP 4: Cek Hasil

#### Cek di Widget:
```
Klik tombol: 📋 Detail Lengkap
```

Lihat table produk, cek:
- **Kolom Produk** → Judul harus bersih (tanpa harga/rating)
- **Baris pertama** → Seharusnya: "ANDO Sandal Selop Cowok Karet Anti Selip Gemoy"

#### Cek di Console (F12):
```
Lihat logs:
[ShopeeMax] 📝 Title extracted: ANDO Sandal Selop Cowok Karet Anti Selip Gemoy
[ShopeeMax] 🏪 Shop found via selector: [selector] → [nama toko]
```

---

## ✅ Expected Results

### Title Extraction:
- ✅ "ANDO Sandal Selop Cowok Karet Anti Selip Gemoy"
- ✅ Tanpa "Rp94.900"
- ✅ Tanpa "-27%"
- ✅ Tanpa "4.9"
- ✅ Tanpa "RB+ Terjual"
- ✅ Tanpa "3-7 HariK"
- ✅ Tanpa "Pilih Lokal"

### Shop Name Extraction:
- ✅ Nama toko yang bersih
- ✅ Tanpa angka/lokasi info
- ✅ Tanpa "Pilih Lokal"

### Data Source:
- ✅ Seharusnya: "🎯 API ACCURATE" (bukan "🔍 DOM FALLBACK")

---

## 🔍 Debugging Jika Masih Salah

### Jika Title Masih Terpotong/Tercampur:

**1. Cek Console Logs:**
```
[ShopeeMax] 📦 Product 1: {
  title: "...",
  titleLength: ...,
  shopName: "...",
  rating: ...
}
```

**2. Cek Data Source:**
```
Widget badge: 🎯 API ACCURATE vs 🔍 DOM FALLBACK
```

**3. Run Debug Script:**
```javascript
// Paste di Console (F12)
// Buka file: debug-live-extension.js
// Copy-paste seluruh isi
// Lihat output validation
```

### Jika Shop Name Masih Salah:

**1. Cek Shop Selectors:**
```
[ShopeeMax] 🏪 Shop found via selector: .selector-name → [shop name]
```

**2. Cek Raw Shop Element:**
```javascript
// Di Console, inspect element shop
document.querySelector('[class*="shop"]')?.textContent
```

**3. Compare dengan API:**
```javascript
// Cek API data
window.capturedAPIProducts[0].shop_name
```

---

## 📊 Test Checklist

- [ ] Extension sudah di-reload
- [ ] Halaman category sudah dibuka
- [ ] Widget sudah muncul
- [ ] Tombol "Detail Lengkap" diklik
- [ ] Title pertama: "ANDO Sandal Selop Cowok..." (tanpa harga)
- [ ] Shop name muncul (bukan "Unknown Shop")
- [ ] Rating muncul (bukan 0, kecuali produk baru)
- [ ] Data source: API ACCURATE
- [ ] Console logs menunjukkan cleaning bekerja

---

## 🎯 Additional Test Cases

Selain URL utama, test juga:

### Test Case 2: Search Page
```
https://shopee.co.id/search?keyword=sandal pria
```
Cek: Title bersih tanpa harga/rating

### Test Case 3: Category Berbeda
```
https://shopee.co.id/Elektronik-cat.11036495?page=0&sortBy=sales
```
Cek: Title bersih, shop name akurat

### Test Case 4: Produk dengan Title Panjang
Cari produk dengan title > 50 karakter
Pastikan tidak terpotong di tengah kata

---

## 💾 Export Test Results

Setelah test, export data untuk verifikasi:

```javascript
// Di Console, jalankan:
const products = window.capturedAPIProducts;
console.log('EXPORTED TEST DATA:');
products.slice(0, 3).forEach((p, i) => {
  console.log(`\nProduct ${i + 1}:`);
  console.log('  Name:', p.name?.substring(0, 60));
  console.log('  Shop:', p.shop_name);
  console.log('  Rating:', p.item_rating?.rating_star);
});
```

Copy output dan simpan untuk reference.

---

## 📝 Bug Report Format

Jika masih ada masalah, report dengan:

```
URL: [URL yang di-test]
EXPECTED:
  Title: [Title yang seharusnya muncul]
  Shop: [Shop yang seharusnya muncul]

ACTUAL:
  Title: [Title yang muncul di widget]
  Shop: [Shop yang muncul di widget]

CONSOLE LOGS:
[Paste relevant logs dari F12 → Console]

SCREENSHOT:
[Attach screenshot widget]
```
