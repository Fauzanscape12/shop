# 🚀 INSTRUKSI TESTING SHOPEEMAX - EARLY NETWORK INTERCEPTION

## ✅ Apa yang Baru?

**Early Network Interception** - Script SEKARANG di-setup SEBELUM page load (`document_start`)

Artinya: Extension akan MENANGKAP API calls sejak awal, tidak perlu scroll dulu!

---

## 📋 LANGKAH TESTING (Ikuti Urutannya):

### **LANGKAH 1: Reload Extension**
1. Buka `brave://extensions/` atau `chrome://extensions/`
2. Cari **ShopeeMax**
3. Klik **Reload** 🔄
4. Tunggu sampai reload selesai

### **LANGKAH 2: Buka Halaman Shopee**
Buka URL ini:
```
https://shopee.co.id/Sepatu-Pria-cat.11042985?page=0&sortBy=sales
```

### **LANGKAH 3: Refresh Halaman**
Tekan **F5** untuk refresh halaman

### **LANGKAH 4: Buka Console**
Tekan **F12** → klik tab **Console**

### **LANGKAH 5: Lihat Output yang Muncul OTOMATIS**

**Berikut output yang HARUS muncul:**

```
[ShopeeMax] 🔌 Setting up early network interception at document_start...
[ShopeeMax] ✅ Early network interception setup COMPLETE!
[ShopeeMax] 🚀 ShopeeMax Analytics Enhanced Extension Loaded!
```

### **LANGKAH 6: Scroll ke Bawah Sedikit**
Scroll perlahan untuk trigger API (shopee lazy-load products)

### **LANGKAH 7: Lihat Console Logs untuk API Capture**

**Berikut output yang diharapkan:**

```
[ShopeeMax] 🎯 API Search call captured!
[ShopeeMax] 📦 API Response received!
Structure: {hasData: true, hasItems: true, hasSections: true, totalItems: 50}
[ShopeeMax] 📦 Using sections format
  Section 0: 50 items
[ShopeeMax] ✅ Found 50 items, extracting...
[ShopeeMax] 📦 Product 1: {
  itemid: 12345,
  shopid: 67890,
  name: "ANDO Sandal Selop...",
  shop_name: "KerryShop-",
  has_shop_name: true
}
[ShopeeMax] 📊 Total captured: 50 products
```

---

## ✅ SUKSES vs ❌ GAGAL

### ✅ **SUKSES - Jika output muncul seperti di atas**

Artinya: API berhasil di-capture dan shop_name ada!

**Lanjut LANGKAH 8**

### ❌ **GAGAL - Jika output berbeda**

**Kemungkinan 1:** Muncul tapi tidak ada `shop_name`
```
shop_name: "❌ MISSING",
has_shop_name: false
```
→ **Masalah:** API tidak mengirim shop_name
→ **Solusi:** Perlu cek manual di Network tab

**Kemungkinan 2:** Tidak muncul sama sekali
```
⚠️ No API products found!
```
→ **Masalah:** Network interception tidak bekerja
→ **Solusi:** Cek apakah extension reload benar

---

## 📊 LANGKAH 8: Cek Widget ShopeeMax

1. **Scroll ke bawah** sampai widget ShopeeMax muncul (floating panel)
2. **Klik tombol** 📋 **Detail Lengkap**
3. **Lihat kolom "Toko"**
4. **Apakah menampilkan nama toko yang benar?**

### Contoh:
```
✅ BENAR: "KerryShop-"
✅ BENAR: "TECHNOLOGY17"
✅ BENAR: "Cellular First"
```

```
❌ SALAH: "Unknown Shop"
❌ SALAH: "produk serupa"
❌ SALAH: "Pilih Lokal"
```

---

## 🔍 LANGKAH 9: Jika Masih Salah - Debug Manual

Jika shop name di widget masih salah, jalankan debug script:

1. **Buka file ini:** `debug-shop-detailed.js`
2. **Copy semua isinya**
3. **Paste ke Console (F12)**
4. **Tekan Enter**
5. **Lihat output yang muncul**

### Contoh Output Debug:

```
========================================
PRODUCT 1
========================================
Item ID: 12345
Shop ID: 67890
Product Name: ANDO Sandal Selop...

📦 RAW API DATA:
  shop_name: "KerryShop-"     ← ADA!
  shop: none
  merchant: none

🔄 CONVERSION RESULT:
  rawShopName: KerryShop-
  final shopName: KerryShop-

✅ VALIDATION:
  ✅ Result: KerryShop-
  ✅ No issues found
```

---

## 📝 FORMAT REPORT

Beri tahu saya dengan format ini:

```
CONSOLE OUTPUT (otomatis saat page load):
[Paste output di sini]

API CAPTURE:
shop_name: "...." (isi shop_name dari Product 1)
has_shop_name: true/false

WIDGET SHOPEEMAX:
Shop name yang muncul di widget: "...."

YANG SEHARUSNYA:
Shop name yang benar: "...."
(Cara cek: Klik produk → Lihat nama toko di halaman detail)

DEBUG OUTPUT (jika perlu):
[Paste output dari debug-shop-detailed.js]
```

---

## 🎯 Target yang Diinginkan:

1. ✅ API ter-capture SEJAK AWAL (tidak perlu scroll dulu)
2. ✅ `shop_name` field ADA di API response
3. ✅ Shop name yang BENAR muncul di widget
4. ✅ Tidak ada "Unknown Shop" atau "produk serupa"

---

**Silakan test sekarang dan report hasilnya!** 🚀
