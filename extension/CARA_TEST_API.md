# 🧪 Cara Test API Detail Produk

## Problem & Solusi

**Error:** "❌ Tidak ada link produk ditemukan!"

**Penyebab:** Script test dijalankan di tempat yang salah atau sebelum produk ter-load.

---

## ✅ Langkah yang BENAR

### Step 1: Buka Halaman Search Shopee

Buka URL ini di browser:
```
https://shopee.co.id/search?keyword=iphone
```

Atau search produk lain:
```
https://shopee.co.id/search?keyword=sepatu
https://shopee.co.id/search?keyword=tas
```

**PENTING:**
- ✅ Gunakan halaman `/search?keyword=...`
- ❌ BUKAN halaman detail produk (`/product-...`)
- ❌ BUKAN halaman utama Shopee (`/`)

---

### Step 2: Tunggu Produk Muncul

Scroll ke bawah sampai:
- [ ] Produk terlihat di layar
- [ ] Ada gambar produk
- [ ] Ada harga produk

**Contoh tampilan:**
```
┌─────────────────────────────────────┐
│ Shopee                               │
│ [Search: iphone]                     │
├─────────────────────────────────────┤
│ ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐   │
│ │ IMG │ │ IMG │ │ IMG │ │ IMG │   │  ← Produk harus visible!
│ │     │ │     │ │     │ │     │   │
│ │ Rp..│ │ Rp..│ │ Rp..│ │ Rp..│   │
│ └─────┘ └─────┘ └─────┘ └─────┘   │
└─────────────────────────────────────┘
```

---

### Step 3: Buka Console Browser

Tekan **F12** atau klik kanan → **Inspect** → tab **Console**

---

### Step 4: Jalankan Script Debug Dulu (Cek Environment)

Copy-paste script ini ke Console:

```javascript
// Cek apakah kita di halaman yang benar
console.log('URL:', window.location.href);
console.log('Path:', window.location.pathname);
console.log('Products:', document.querySelectorAll('a[href*="/product-"]').length);
```

**Expected Output:**
```
URL: https://shopee.co.id/search?keyword=iphone
Path: /search
Products: 30  ← Angka harus > 0
```

**Jika "Products: 0":**
- Scroll ke bawah lagi
- Tunggu produk termuat
- Jalankan script cek lagi

---

### Step 5: Jalankan Script Test API

Setelah "Products: > 0", jalankan:

**Version Simple (Recommended):**

Copy-paste isi file `test-api-simple.js` ATAU jalankan:

```javascript
(async function() {
  const links = Array.from(document.querySelectorAll('a'))
    .map(a => a.href)
    .filter(href => href && href.includes('/product-'))
    .slice(0, 1);

  if (links.length === 0) {
    console.error('❌ Scroll dulu, jalankan lagi!');
    return;
  }

  const match = links[0].match(/product-(\d+)-(\d+)/);
  if (!match) return;

  const [_, shopid, itemid] = match;

  console.log('Testing API...');
  console.log('ItemID:', itemid);
  console.log('ShopID:', shopid);

  const res = await fetch(`https://shopee.co.id/api/v4/product/get_product_detail?itemid=${itemid}&shopid=${shopid}`);
  const data = await res.json();

  if (data?.data?.item) {
    const item = data.data.item;
    console.log('✅ SUCCESS!');
    console.log('Reviews:', item.cmt_count);
    console.log('Upload:', new Date(item.created_time * 1000).toLocaleDateString('id-ID'));
    console.log('Rating:', item.item_rating?.rating_star);
  }
})();
```

---

## 📊 Hasil yang Diharapkan

### ✅ SUCCESS Output:

```
Testing API...
ItemID: 123456789
ShopID: 987654321
✅ SUCCESS!
Reviews: 1523
Upload: 15 Jan 2024
Rating: 4.9
```

### ❌ ERROR Output & Solusi:

#### Error 1: "Products: 0"
```
Solusi:
1. Scroll ke bawah
2. Tunggu produk muncul
3. Refresh page (F5)
4. Jalankan script lagi
```

#### Error 2: "HTTP 403" / "HTTP 404"
```
Solusi:
1. Login ke Shopee dulu
2. Atau tunggu beberapa saat
3. Coba produk lain
```

#### Error 3: "Invalid response"
```
Solusi:
1. Shopee mungkin mengubah API
2. Cek tab Network (F12 → Network)
3. Cari request ke "get_product_detail"
```

---

## 🔍 Cek Extension Widget

Setelah API test berhasil, cek widget:

1. Scroll ke atas/bawah halaman
2. Cari widget "📊 ShopeeMax Analytics"
3. Klik "📋 Detail Lengkap"
4. Lihat apakah kolom "Ulasan" dan "Diposting" terisi

**Jika widget tidak muncul:**
```
1. Buka chrome://extensions/
2. Cari "ShopeeMax Analytics"
3. Klik Refresh 🔄
4. Refresh halaman Shopee (F5)
```

---

## 🎯 Quick Test (Satu Baris)

Jika malas copy-paste panjang, jalankan ini di Console:

```javascript
console.log('Products:', document.querySelectorAll('a[href*="/product-"]').length, '| URL:', window.location.href);
```

**Output harus:**
```
Products: 20 | URL: https://shopee.co.id/search?keyword=...
```

Jika `Products: 0` → **Scroll dulu!**

---

## 📝 Checklist Sebelum Test

- [ ] Buka `https://shopee.co.id/search?keyword=...`
- [ ] Tunggu produk muncul (scroll jika perlu)
- [ ] Buka Console (F12)
- [ ] Jalankan: `console.log(document.querySelectorAll('a[href*="/product-"]').length)`
- [ ] Pastikan output > 0
- [ ] Baru jalankan script test API

---

## Masih Error?

Kirim screenshot/console output dengan info:
1. URL halaman saat ini
2. Hasil `document.querySelectorAll('a[href*="/product-"]').length`
3. Pesan error lengkap
