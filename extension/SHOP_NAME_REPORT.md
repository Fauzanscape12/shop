# 📋 Shop Name Issue Report Template

## 🔍 Informasi yang Dibutuhkan

Untuk memperbaiki shop name yang salah, saya butuh informasi spesifik:

---

## 📝 Format Report (Copy-Paste Ini):

```
URL HALAMAN:
[Isi URL Shopee yang dibuka]

CONTOH PRODUK:
[Isi dengan contoh konkret, misalnya:]
Produk: ANDO Sandal Selop Cowok Karet Anti Selip Gemoy
Posisi: Produk ke-1 di halaman

DI WIDGET SHOPEEMAX:
Shop name yang muncul: "...."

YANG SEHARUSNYA:
Shop name yang benar: "...."
(Manual cek: klik produk, lihat nama toko di halaman detail)

CONSOLE OUTPUT:
[Paste output dari script debug-shop-detailed.js]

Screenshot:
[Screenshot widget yang menunjukkan shop name yang salah]
```

---

## 🎯 Contoh Report yang Baik:

```
URL HALAMAN:
https://shopee.co.id/Sepatu-Pria-cat.11042985?page=0&sortBy=sales

CONTOH PRODUK:
Produk: ANDO Sandal Selop Cowok Karet Anti Selip Gemoy
Posisi: Produk ke-3 (baris ke-3)

DI WIDGET SHOPEEMAX:
Shop name yang muncul: "Unknown Shop"
Atau: "Nama yang salah banget"

YANG SEHARUSNYA:
Shop name yang benar: "KerryShop-"
(Cara cek: Klik produk → Lihat di bawah harga → Nama tokonya KerryShop-)

CONSOLE OUTPUT:
Product 3:
Item ID: 12345
Shop ID: 67890
Product Name: ANDO Sandal...

RAW API DATA:
  shop_name: "KerryShop-"
  shop: none
  merchant: none

CONVERSION RESULT:
  rawShopName: KerryShop-
  final shopName: KerryShop-

VALIDATION:
  ✅ Result: KerryShop-
  ✅ No issues found

Screenshot:
[Screenshot]
```

---

## 🔧 Cara Cek Shop Name yang Benar:

### Method 1: Klik Produk
1. Klik produk yang dimaksud
2. Di halaman detail, scroll ke bawah
3. Lihat di bawah harga/label toko
4. Nama toko biasanya ada di sana

### Method 2: Hover Produk
1. Hover mouse di produk di halaman category
2. Tunggu tooltip/preview muncul
3. Kadang nama toko muncul di situ

### Method 3: Cek URL
1. Klik produk
2. Lihat URL: `shopee.co.id/product-{shop_id}-{item_id}`
3. `{shop_id}` bisa di-crosscheck

---

## 🎨 Dari Debug Script, Cek Bagian Ini:

### Bagian RAW API DATA:
```
RAW API DATA:
  shop_name: "NAMA YANG BENAR" ← Ini dari API
```

### Bagian CONVERSION RESULT:
```
final shopName: "NAMA HASIL KONVERSI" ← Ini yang masuk ke widget
```

### Jika BEDA:
- **shop_name ada** tapi **final shopName beda** → Masalah di cleaning logic
- **shop_name: ❌ MISSING** → Masalah di API atau field mapping

---

## 💡 Tips Report:

1. **Sertakan CONTOH KONKRET**
   - Jangan bilang "semua salah"
   - Sebutkan "produk ke-1", "produk ke-3", dll

2. **Sertakan OUTPUT CONSOLE**
   - Copy-paste output dari `debug-shop-detailed.js`
   - Ini sangat penting untuk diagnosa

3. **Sertakan SCREENSHOT**
   - Screenshot widget yang menunjukkan shop name
   - Screenshot console untuk melihat logs

4. **Jelaskan PERBEDAANNYA**
   - Apa yang muncul vs apa yang seharusnya muncul
   - Apakah selalu "Unknown Shop" atau nama lain yang salah

---

## 📊 Kemungkinan Masalah:

### Problem A: shop_name ADA di API, tapi widget menunjukkan beda
→ **Solusi:** Perbaiki cleaning logic

### Problem B: shop_name TIDAK ADA di API
→ **Solusi:** Cari field lain di API yang menyimpan shop name

### Problem C: API tidak ter-capture sama sekali
→ **Solusi:** Perbaiki network interception

---

Dengan informasi lengkap ini, saya bisa memperbaiki dengan tepat! 🎯
