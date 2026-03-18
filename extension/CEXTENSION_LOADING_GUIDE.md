# 📋 Checklist Extension Loading

## Problem: Extension Tidak Ter-load

Error `Cannot read properties of undefined (reading 'size')` berarti extension belum berjalan.

---

## ✅ Langkah Perbaikan (Urut!)

### Step 1: Buka Extension Manager

Buka tab baru:
```
chrome://extensions/
```

Atau:
- Klik 3 titik di pojok kanan atas Chrome
- More Tools → Extensions

---

### Step 2: Cari "ShopeeMax Analytics"

Di halaman Extensions, cari card yang bertuliskan:
- **Name:** ShopeeMax Analytics
- **Version:** 1.0.0

---

### Step 3: Cek Status Extension

**A. Jika extension ADA:**
- Cek tombol di pojok kanan bawah card
- Pastikan tombol **ON** (warna biru)
- Jika OFF/kelabu, klik untuk ON

**B. Jika extension TIDAK ADA:**
- Klik "Load unpacked"
- Pilih folder: `D:\PROject\shopee-intelligence-platform\extension\build\chrome-mv3-prod`
- Klik "Select Folder"

---

### Step 4: Reload Extension

**PENTING!** Klik tombol **Refresh** 🔄 di card extension

Lokasi tombol:
- Di pojok kanan bawah card extension
- Icon panah melingkar (🔄)

---

### Step 5: Kembali ke Halaman Shopee

Buka tab baru atau kembali ke:
```
https://shopee.co.id/search?keyword=iphone
```

---

### Step 6: Refresh Halaman (PENTING!)

Tekan **F5** atau **Ctrl+R** untuk refresh halaman Shopee

---

### Step 7: Tunggu 5-10 Detik

Setelah refresh:
- Tunggu halaman termuat
- Scroll ke bawah sedikit
- Tunggu 5-10 detik untuk extension inisialisasi

---

### Step 8: Cek Console

Tekan **F12** → tab **Console**

Scroll ke atas dan cari log:

```
[ShopeeMax] 🔌 DOM-only mode initialized
[ShopeeMax] 🌐 Setting up network interception...
[ShopeeMax] ✅ Network interception setup complete!
[ShopeeMax] 🤖 Starting Smart Product Detection...
```

**Jika ADA:** Extension berjalan ✅
**Jika TIDAK ADA:** Extension tidak ter-load ❌

---

### Step 9: Jalankan Script Check

Copy-paste script ini ke Console:

```javascript
// Cek extension dengan aman
const check = () => {
  console.log('Extension Check:');
  console.log('- Variables:', typeof window.capturedProductDetails !== 'undefined' ? 'FOUND' : 'NOT FOUND');
  console.log('- Widget:', document.getElementById('shopeemax-search-widget') ? 'FOUND' : 'NOT FOUND');
  console.log('- Products:', document.querySelectorAll('[data-sqe="item"]').length);
};
check();
```

**Expected Output:**
```
Extension Check:
- Variables: FOUND
- Widget: FOUND
- Products: 45
```

---

### Step 10: Cari Widget di Halaman

Scroll ke atas/bawah halaman untuk mencari widget:

**Tampilan Widget:**
- Background gradient ungu
- Judul: "📊 ShopeeMax Analytics"
- Ada kartu-kartu statistik
- Tombol: "📋 Detail Lengkap", "💾 Simpan", "📥 Export CSV"

---

## 🔧 Jika Masih Tidak Muncul

### Checklist:

- [ ] Extension di-reload (klik tombol 🔄)
- [ ] Extension ON (tombol biru)
- [ ] Halaman Shopee di-refresh (F5)
- [ ] Tunggu 5-10 detik
- [ ] Tidak ada error merah di Console
- [ ] Ada log "[ShopeeMax]" di Console

### Jika Masih Gagal:

**Kirim informasi ini:**

1. **Screenshot chrome://extensions/**
   - Tunjukkan ShopeeMax Analytics card
   - Pastikan tombol ON (biru)

2. **Screenshot Console (F12)**
   - Scroll dari atas sampai bawah
   - Tunjukkan semua log
   - Tunjukkan error (jika ada, tulisan merah)

3. **Hasil Script Check:**
```javascript
console.log({
  ext: typeof window.capturedProductDetails !== 'undefined',
  widget: !!document.getElementById('shopeemax-search-widget'),
  products: document.querySelectorAll('[data-sqe="item"]').length
});
```

---

## 📝 Visual Guide

```
┌─────────────────────────────────────────┐
│ chrome://extensions/                    │
├─────────────────────────────────────────┤
│                                         │
│  ┌───────────────────────────────────┐ │
│  │ ShopeeMax Analytics               │ │
│  │ Version: 1.0.0                   │ │
│  │                                  │ │
│  │ [Details] [Remove]               │ │
│  │                                  │ │
│  │          [ ON ]  [ 🔄 Refresh ]  │ │  ← Klik Refresh!
│  └───────────────────────────────────┘ │
│                                         │
└─────────────────────────────────────────┘
```

---

## ⚠️ Error Common

### Error: "Cannot read properties of undefined"

**Artinya:** Extension belum ter-load

**Solusi:**
1. chrome://extensions/
2. Cari "ShopeeMax Analytics"
3. Klik Refresh 🔄
4. Refresh halaman Shopee (F5)

---

### Error: 404 di Console

**Artinya:** API fetch gagal (normal untuk metode fetch manual)

**Solusi:**
Gunakan metode **Network Interception**:
- Klik produk → Tunggu → Back
- Data akan ter-capture otomatis

---

## 🎯 Quick Fix

Jika malas baca panjang, ikuti ini saja:

```
1. chrome://extensions/
2. Cari "ShopeeMax Analytics"
3. Klik Refresh 🔄
4. Kembali ke Shopee
5. Tekan F5
6. Tunggu 10 detik
7. Scroll ke bawah
8. Cari widget ungu "📊 ShopeeMax Analytics"
```

---

Coba sekarang dan kirim hasil Console log jika masih error! 🔧
