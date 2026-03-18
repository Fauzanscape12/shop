# 🔄 Uninstall & Reinstall Extension (Clean Install)

## Masalah
Error masih muncul karena browser masih menggunakan file lama (cache).

---

## ✅ Solusi: Clean Install

### Step 1: Remove Extension Lama

1. Buka `chrome://extensions/`
2. Cari **"ShopeeMax Analytics"**
3. Klik tombol **"Remove"** (buang extension)
4. Konfirmasi dengan klik **"Remove"**

---

### Step 2: Clear Build Folder (Opsional tapi Disarankan)

Buka terminal/command prompt:

```bash
cd D:\PROject\shopee-intelligence-platform\extension
rmdir /s /q build
npm run build
```

Atau jika menggunakan PowerShell:
```powershell
cd D:\PROject\shopee-intelligence-platform\extension
Remove-Item -Recurse -Force build
npm run build
```

---

### Step 3: Install Extension Baru

1. Buka `chrome://extensions/`
2. Aktifkan **Developer mode** (pojok kanan atas - toggle ON)
3. Klik tombol **"Load unpacked"**
4. Pilih folder: `D:\PROject\shopee-intelligence-platform\extension\build\chrome-mv3-prod`
5. Klik **"Select Folder"**

---

### Step 4: Verify Installation

Di `chrome://extensions/`, pastikan:
- ✅ "ShopeeMax Analytics" muncul di list
- ✅ Status: "Enabled"
- ✅ Tidak ada error warning

---

### Step 5: Refresh Halaman Shopee

1. Buka tab baru: `https://shopee.co.id/search?keyword=iphone`
2. Tunggu halaman termuat
3. **Tunggu 10 detik** untuk extension inisialisasi

---

### Step 6: Cek Console

Tekan **F12** → tab **Console**

**Expected Output (SUKSES):**
```
[ShopeeMax] 🔌 DOM-only mode initialized
[ShopeeMax] 🌐 Setting up network interception...
[ShopeeMax] ✅ Network interception setup complete!
[ShopeeMax] 🤖 Starting Smart Product Detection...
[ShopeeMax] ✅ Successfully scraped 45 products from DOM
```

**Error yang TIDAK BOLEH Muncul:**
```
❌ Uncaught ReferenceError: Cannot access 'S' before initialization
```

Jika error ini masih muncul → Build belum bersih, ulangi Step 2.

---

## 🔍 Debug

### Cek File Build

Buka folder:
```
D:\PROject\shopee-intelligence-platform\extension\build\chrome-mv3-prod
```

Cari file:
- `SearchPageAnalytics.xxx.js` (xxx = random hash)

Buka file tersebut dengan text editor, cari:
```
products={products}
```

Jika masih ada → Build belum bersih → Hapus folder build dan rebuild.

---

### Cek Source Code

Buka file source:
```
D:\PROject\shopee-intelligence-platform\extension\contents\SearchPageAnalytics.tsx
```

Cari baris ~2555 (widgetRoot.render):

**Seharusnya TIDAK ADA:**
```typescript
products={products}
```

**Yang benar:**
```typescript
<SummaryCard
  summary={summary}
  onShowDetail={() => setShowModal(true)}
  onSaveData={() => { ... }}
  onExportCSV={() => exportToCSV(products, keyword)}
  onViewHistory={() => setShowHistory(true)}
  saved={saved}
  productsCount={products.length}
  keyword={keyword}
/>
```

---

## ⚠️ Quick Fix (Jika Malas Uninstall)

Coba ini dulu:

1. `chrome://extensions/`
2. ShopeeMax Analytics → Klik **Refresh** 🔄 5x (klik berkali-kali)
3. Kembali ke Shopee
4. **Ctrl+Shift+R** (Hard refresh)
5. Tutup semua tab Shopee
6. Buka tab baru Shopee

Jika masih error → Lakukan clean install (Step 1-6).

---

## 📝 Checklist

Sebelum install baru:
- [ ] Remove extension lama
- [ ] Delete folder `build/`
- [ ] Run `npm run build`
- [ ] Load unpacked dari folder build baru
- [ ] Refresh halaman dengan Ctrl+Shift+R

---

## 🚨 Masih Error?

Jalankan di Console:

```javascript
// Cek versi file
const script = document.querySelector('script[src*="SearchPageAnalytics"]');
if (script) {
  console.log('Script loaded:', script.src);
  console.log('Timestamp:', new Date().getTime());
}

// Cek error
console.log('Extension status:', {
  hasError: !!document.querySelector('.error-message'),
  variables: typeof window.capturedProductDetails !== 'undefined'
});
```

Kirim output-nya ke saya!
