# 🔧 Development Workflow dengan Auto-Detection Error

## Setup Satu Kali

### 1. Install Development Tools
```bash
cd D:\PROject\shopee-intelligence-platform\extension
npm install -D nodemon concurrently chokidar
```

### 2. Update package.json Scripts
```json
{
  "scripts": {
    "dev": "plasmo dev",
    "build": "plasmo build && echo '✅ Build complete! Please reload extension'",
    "dev:full": "concurrently \"npm run dev\" \"node watch-build.js\"",
    "test:manual": "node watch-build.js"
  }
}
```

---

## 🚀 Cara Development (Workflow Baru)

### Opsi 1: Hot Reload (Recommended)

**Terminal 1:**
```bash
npm run dev
```
- Plasmo akan auto-reload extension saat ada perubahan
- Cukup save file → extension auto-reload
- Refresh halaman Shopee (F5)

**Terminal 2 (Test):**
```bash
node watch-build.js
```
- Script akan mendeteksi build baru
- Beri notifikasi untuk refresh

---

### Opsi 2: Manual Test (Current)

**Setiap kali selesai update code:**

1. **Build:**
```bash
npm run build
```

2. **Reload Extension:**
   - `chrome://extensions/`
   - ShopeeMax → Refresh 🔄

3. **Refresh Halaman:**
   - Shopee: `Ctrl+Shift+R` (Hard Refresh)

4. **Auto-Test (Jalankan di Console F12):**
```javascript
fetch('file:///D:/PROject/shopee-intelligence-platform/extension/contents/auto-test.tsx')
  .then(r => r.text())
  .then(eval)
  .catch(() => console.log('Run this instead:\n// Copy-paste isi auto-test.tsx ke Console'));
```

Atau lebih simple, jalankan test script:
```javascript
(function() {
  console.log('🧪 Quick Test:');
  console.log('- Widget:', document.getElementById('shopeemax-search-widget') ? '✅' : '❌');
  console.log('- Variables:', typeof window.capturedProductDetails !== 'undefined' ? '✅' : '❌');
  console.log('- Products:', document.querySelectorAll('[data-sqe="item"]').length);

  // Cek error
  const widget = document.getElementById('shopeemax-search-widget');
  if (widget) {
    console.log('- Shows products:', widget.textContent.includes('Tidak ada produk') ? '❌' : '✅');
    const match = widget.textContent.match(/(\d+)/);
    console.log('- Product count:', match ? match[1] : '0');
  }
})();
```

---

## 📋 Error Detection Otomatis

### Di Console Browser (F12), ketika refresh halaman:

**AKAN OTOMATIS MUNCUL:**
```
═══════════════════════════════════════════════════════
🧪 ShopeeMax Auto-Test Running...
═══════════════════════════════════════════════════════

📍 Current URL: https://shopee.co.id/search?keyword=...
📅 Time: 18/03/2025, 21:30:45

📍 TEST 1: Extension Variables
   window.capturedProductDetails: ✅ EXISTS
   Cached products: 15

📍 TEST 2: Widget Status
   Widget element: ✅ FOUND
   Widget visible: YES
   Has product data: YES
   Product count: 59

📊 TEST SUMMARY
✅ ALL TESTS PASSED!
```

**JIKA ERROR:**
```
❌ TESTS FAILED!

Issues:
1. Widget element not found
2. Extension variables not found

💡 Copy seluruh output ini dan kirim ke developer
```

---

## 🔄 Build & Test dalam Satu Command

Buat file `watch-build.js`:

```javascript
const chokidar = require('chokidar');
const { exec } = require('child_process');

console.log('👀 Watching build folder for changes...\n');

const watcher = chokidar.watch('build/chrome-mv3-prod', { persistent: true });

watcher.on('change', (path) => {
  console.log(`\n✨ Build changed! File: ${path}`);
  console.log('\n🔄 NEXT STEPS:');
  console.log('   1. chrome://extensions/ → ShopeeMax → Refresh 🔄');
  console.log('   2. Shopee: Ctrl+Shift+R (Hard Refresh)');
  console.log('   3. Check Console for auto-test results\n');
});

console.log('🚀 Watcher started! Press Ctrl+C to stop\n');
```

---

## 📊 Summary

### Untuk Developer (Anda):
- Saya tidak bisa melihat error secara langsung karena browser security
- Gunakan **Auto-Test** untuk detect error otomatis
- Output auto-test langsung terlihat di Console

### Untuk User (Saya):
- User menjalankan script test → Output langsung terlihat di Console
- Saya minta screenshot Console → Error langsung terlihat
- Tidak perlu menunggu user lapor error

---

## 🎯 Best Practice Workflow

```
1. Edit code
2. npm run build
3. Chrome: Refresh extension + Hard refresh halaman
4. Console F12 → Auto-test results langsung muncul
5. Screenshot jika error
```

Dengan ini, **error langsung terdeteksi** saat refresh halaman!
