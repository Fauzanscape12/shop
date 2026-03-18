# 🧪 LIVE TESTING CHECKLIST

## ⚠️ Automated Test Tidak Dapat Dijalankan

Chrome tidak ditemukan di sistem PATH. Silakan ikuti panduan manual di bawah ini.

---

## 📋 STEP-BY-STEP TESTING MANUAL

### Step 1: Install Extension (2 menit)

#### 1.1 Buka Chrome Extensions Page
- **Cara 1:** Ketik di address bar: `chrome://extensions/`
- **Cara 2:** Menu (3 titik) → More Tools → Extensions
- **Cara 3:** Ctrl+Shift+E

#### 1.2 Enable Developer Mode
- Cari toggle "Developer mode" di pojok kanan atas
- Klik untuk enable (akan jadi biru)

#### 1.3 Load Extension
1. Klik tombol **"Load unpacked"**
2. File browser akan terbuka
3. Navigate ke folder:
   ```
   D:\PROject\shopee-intelligence-platform\extension\build\chrome-mv3-dev
   ```
4. Klik **"Select Folder"**

#### 1.4 Verify Installation
✅ Extension "ShopeeMax Analytics" muncul di list
✅ Status: "Enabled"
✅ Ada icon extension

---

### Step 2: Test Widget di Shopee (3 menit)

#### 2.1 Buka Shopee
```
https://shopee.co.id
```

#### 2.2 Cari Produk
- Ketik di search box: **"kondom"** atau apa saja
- Tekan Enter
- URL akan jadi: `https://shopee.co.id/search?keyword=kondom`

#### 2.3 Scroll ke Bawah
- Scroll perlahan ke bawah
- Lewati bagian "Sponsored Products" / Iklan
- **STOP** setelah lewat iklan

#### 2.4 Verify Widget Muncul
🎯 Anda akan melihat:

```
╔═══════════════════════════════════════════════════════╗
║ 📊 ShopeeMax Analytics      Data Real-time dari Shopee ║
╠═══════════════════════════════════════════════════════╣
║ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐     ║
║ │📦Total  │ │🛒Sales  │ │💰Revenue│ │📊Avg    │ ... ║
║ │  Item   │ │         │ │         │ │  Omset  │     ║
║ │   45    │ │  12.5k  │ │  Rp8M   │ │  Rp2M   │     ║
║ └─────────┘ └─────────┘ └─────────┘ └─────────┘     ║
║                                                   ║
║ [💾Simpan ke Dashboard] [📋Tampilkan Data Lengkap]  ║
╚═══════════════════════════════════════════════════════╝
```

✅ Widget dengan gradient purple
✅ 6 metric cards dengan angka
✅ 2 tombol action

---

### Step 3: Test Tombol "Tampilkan Data Lengkap" (1 menit)

#### 3.1 Klik Tombol
- Klik **"📋 Tampilkan Data Lengkap"**

#### 3.2 Verify Modal Muncul
🎯 Anda akan melihat popup modal dengan:

```
╔═══════════════════════════════════════════════════════════╗
║ 📊 Detail Analitik Produk                             ✕  ║
╠═══════════════════════════════════════════════════════════╣
║ Menampilkan 45 produk (tanpa iklan)                      ║
╠═══════════════════════════════════════════════════════════╣
║ Produk              │Rating│Harga │30h│Total│Trend      ║
║ [img]               │      │      │    │     │           ║
║ Kondom Sutra        │4.8 ⭐│19.900│169 │565  │🔥 HOT    ║
║ Super Tipis         │      │      │    │     │           ║
║ Toko ABC            │      │      │    │     │           ║
║ Peringkat: #1       │      │      │    │     │           ║
╟───────────────────────────────────────────────────────────╢
║ [img] Kondom Fiesta │4.7 ⭐│27.900│135 │449  │📈TRENDING║
║ ...                                                    ║
╚═══════════════════════════════════════════════════════════╝
```

✅ Header dengan title dan close button
✅ Tabel dengan kolom lengkap
✅ Gambar produk di setiap row
✅ Nama produk dan toko
✅ Peringkat (#1, #2, dst)
✅ Rating dengan bintang
✅ Harga terformat
✅ Trend badge (HOT/TRENDING/STABLE)

#### 3.3 Tutup Modal
- Klik **✕** di pojok kanan atas
- Modal akan menutup

---

### Step 4: Test "Simpan ke Dashboard" (2 menit)

#### 4.1 Pastikan Backend Berjalan
Buka terminal baru dan cek:
```bash
curl http://localhost:8000/health
```

Expected output:
```json
{"service":"ShopeeIntelligence","status":"healthy","version":"1.0.0"}
```

#### 4.2 Klik Tombol Simpan
- Di halaman Shopee (widget masih terlihat)
- Klik **"💾 Simpan ke Dashboard"**

#### 4.3 Verify Button Changes
- Button akan berubah jadi: **"✅ Data Tersimpan"**
- Button akan disabled (tidak bisa diklik lagi)

#### 4.4 Cek Console Log
1. Tekan **F12** (atau Klik Kanan → Inspect)
2. Pilih tab **Console**
3. Cari log:

```javascript
[ShopeeMax] Data submitted successfully: {
  success: true,
  message: "Successfully saved X products",
  keyword: "kondom",
  products_saved: 45
}
```

✅ Log muncul dengan data produk
✅ Status: success

#### 4.5 Cek Network Request
1. Di DevTools (F12), pilih tab **Network**
2. Filter ketik: `search-analytics`
3. Cari request: `submit?keyword=kondom`
4. Klik request tersebut
5. Cek:
   - Status: **200 OK**
   - Response: JSON dengan data produk
   - Timing: ~100-500ms

---

### Step 5: Verify di Dashboard (2 menit)

#### 5.1 Buka Dashboard
```
http://localhost:3001
```

#### 5.2 Check Summary Metrics
Lihat angka-angka di dashboard:

| Metric | Before | After |
|--------|--------|-------|
| Total Item | 0 | 45 |
| Total Penjualan | 0 | 12,500+ |
| Total Pendapatan | 0 | Rp 8,000,000+ |

✅ Angka bertambah sesuai data dari Shopee

#### 5.3 Check Product List
- Scroll ke bawah ke "Produk & Analisis"
- Produk dari Shopee akan muncul di list
- Setiap produk punya:
  - Nama produk
  - Rating
  - Harga
  - Sales
  - Trend score

---

### Step 6: Test Auto-Update (1 menit)

#### 6.1 Infinite Scroll Test
1. Di halaman pencarian Shopee
2. Scroll ke paling bawah
3. Tunggu Shopee load produk baru
4. Scroll lagi ke bawah

#### 6.2 Verify Widget Updates
- Widget akan otomatis update
- Angka metrics berubah
- Total item bertambah
- Sales/revenue bertambah

✅ Widget auto-update tanpa refresh halaman

---

## ✅ SUCCESS CRITERIA

Semua harus ✅:

- [ ] Extension installed di chrome://extensions/
- [ ] Widget muncul di halaman pencarian Shopee
- [ ] 6 metric cards menampilkan angka
- [ ] Modal "Tampilkan Data Lengkap" works
- [ ] Tabel detail produk lengkap
- [ ] Tombol "Simpan ke Dashboard" works
- [ ] Console log: "Data submitted successfully"
- [ ] Network request: 200 OK
- [ ] Produk muncul di localhost:3001
- [ ] Dashboard metrics bertambah
- [ ] Widget auto-update saat scroll

---

## 🐛 TROUBLESHOOTING

### Widget Tidak Muncul?

**Solution:**
1. Refresh halaman (Ctrl+R)
2. Check extension enabled
3. Check URL: harus `/search?keyword=xxx`
4. Scroll ke bawah lewat iklan
5. Reload extension:
   - Buka `chrome://extensions/`
   - Klik "Reload" icon di ShopeeMax

### "Simpan ke Dashboard" Error?

**Solution:**
1. Pastikan backend berjalan:
   ```bash
   cd backend
   venv\Scripts\activate
   python -m uvicorn src.main:app --reload --host 0.0.0.0 --port 8000
   ```

2. Test health:
   ```bash
   curl http://localhost:8000/health
   ```

3. Check CORS error di console:
   - Jika ada CORS error, restart backend

### Data Kosong/0?

**Solution:**
1. Shopee mungkin mengubah DOM structure
2. Check DevTools → Console untuk errors
3. Inspect element produk di Shopee
4. Update selectors di `SearchPageAnalytics.tsx`

---

## 📊 Test Results Template

Setelah testing, isi ini:

```
## Test Results - [TANGGAL]

### Environment:
- Chrome Version: ...
- OS: Windows 11
- Backend: Running (Port 8000)
- Frontend: Running (Port 3001)

### Test Cases:

✅/❌ Extension Installation
   - Notes: ...

✅/❌ Widget Appears
   - Notes: ...

✅/❌ Summary Metrics
   - Total Item: [angka]
   - Total Sales: [angka]
   - Total Revenue: [angka]
   - Notes: ...

✅/❌ Modal Detail
   - Notes: ...

✅/❌ Save to Dashboard
   - Console log: ...
   - Network status: ...
   - Notes: ...

✅/❌ Dashboard Integration
   - Products appear: Yes/No
   - Notes: ...

✅/❌ Auto-Update
   - Notes: ...

### Issues Found:
1. ...
2. ...

### Screenshots:
(Ambil screenshot widget dan dashboard)
```

---

## 🎯 Ready to Test?

Ikuti step di atas satu per satu. Report hasilnya di sini!

Good luck! 🚀
