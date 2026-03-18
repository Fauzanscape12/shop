# 🛒 ShopeeMax Analytics Extension

**Chrome Extension untuk analisis produk Shopee dari halaman search/category**

## 🎯 Fitur Utama:

- ✅ **Scrape Produk** - Ambil data produk dari halaman Shopee
- ✅ **Summary Metrics** - Total item, sales, revenue, trend
- ✅ **Detail Table** - Lihat data per produk lengkap
- ✅ **Deteksi Iklan** - Bedakan produk iklan vs organik
- ✅ **Lokasi Toko** - Kabupaten/Kota toko (clean format)
- ✅ **Sales Per Bulan** - Estimasi penjualan bulanan
- ✅ **Export Data** - Simpan ke CSV/Excel
- ✅ **Save History** - Simpan dan bandingkan data

---

## 📦 Installation:

### **1. Clone & Install**
```bash
cd extension
npm install
```

### **2. Build**
```bash
npm run build
```

### **3. Load di Chrome**
1. Buka `chrome://extensions/`
2. Enable **Developer Mode**
3. Klik **Load unpacked**
4. Pilih folder: `extension/build/chrome-mv3-prod/`

---

## 🚀 Cara Pakai:

### **Step 1: Buka Shopee**
```
https://shopee.co.id/search?keyword=sepatu pria
Atau:
https://shopee.co.id/Sepatu-Pria-cat.11042985
```

### **Step 2: Tunggu Widget Muncul**
- Widget muncul otomatis setelah 4-5 detik
- Scroll sedikit jika perlu

### **Step 3: Lihat Analisis**
- **Summary Card** → Total metrics di halaman
- **Detail Table** → Klik "📋 Detail Lengkap"
- **Save Data** → Klik "💾 Simpan ke Dashboard"

---

## 📊 Data yang Di-Extract:

| Field | Tersedia | Contoh |
|-------|----------|--------|
| Title | ✅ | "Kaos Kaki Sport..." |
| Price | ✅ | Rp 5.460 |
| Sold | ✅ | 4,810 (total) |
| Rating | ✅ | 4.8 ⭐ |
| Location | ✅ | "Kab. Bandung" |
| Ad Status | ✅ | Iklan/Organik |
| Sales/Bulan | ✅ | ±480 (estimasi) |
| Review Count | ❌ | N/A (tidak ada di search page) |
| Posting Date | ❌ | N/A (tidak ada di search page) |
| Shop Name | ❌ | N/A (tidak ada di search page) |

---

## ⚠️ Keterbatasan (PENTING!):

### **Yang TIDAK Tersedia (Bukan Bug):**

**1. Review Count (Ulasan)**
```
STATUS: N/A
ALASAN: Shopee TIDAK menampilkan review count di halaman search/category
WHERE: Hanya ada di halaman detail produk
```

**2. Posting Date (Tanggal Posting)**
```
STATUS: N/A
ALASAN: Shopee TIDAK menampilkan tanggal posting di halaman search/category
WHERE: Hanya ada di halaman detail produk
```

**3. Shop Name (Nama Toko)**
```
STATUS: N/A / Unknown
ALASAN: Shopee TIDAK menampilkan shop name di halaman search/category
WHERE: Hanya ada di halaman detail produk
ALTERNATIF: Gunakan lokasi toko (Kab. Bandung, dll)
```

**Mengapa?**
Shopee **hanya menampilkan** informasi tertentu di halaman search untuk efisiensi. Info lengkap (review, tanggal, shop name) hanya ada di halaman detail produk.

---

## 📁 Struktur Project:

```
extension/
├── contents/
│   ├── SearchPageAnalytics.tsx    # Widget untuk halaman search/category
│   └── ProductAnalysis.tsx         # Widget untuk halaman detail produk
├── build/                           # Hasil build
│   ├── chrome-mv3-prod/            # Production build
│   └── chrome-mv3-dev/             # Development build
├── node_modules/                    # Dependencies
├── package.json                     # Config & dependencies
├── plasmo.config.ts                # Plasmo framework config
├── STATUS_TERKINI.md               # Status terbaru
├── PANDUAN_PENGGUNA.md              # Panduan lengkap
├── TROUBLESHOOTING.md               # Solusi masalah
└── CHANGELOG.md                      # Riwayat perubahan
```

---

## 🔧 Development:

### **Mode:** DOM Only (No API Interception)

Extension menggunakan **DOM scraping saja** tanpa API interception karena:
- ✅ Lebih stabil
- ✅ Tidak mudah diblokir Shopee
- ✅ Code lebih simple
- ✅ Maintenance lebih mudah

### **Build:**
```bash
npm run build
npm run dev  # Development mode
```

### **Tech Stack:**
- **Framework:** Plasmo
- **Language:** TypeScript + React
- **Target:** Chrome MV3

---

## 📖 Dokumentasi:

- **[STATUS_TERKINI.md](STATUS_TERKINI.md)** - Status fitur & keterbatasan
- **[PANDUAN_PENGGUNA.md](PANDUAN_PENGGUNA.md)** - Panduan lengkap penggunaan
- **[TROUBLESHOOTING.md](TROUBLESHOOTING.md)** - Solusi masalah umum
- **[CHANGELOG.md](CHANGELOG.md)** - Riwayat perubahan versi

---

## 🐛 Troubleshooting:

### **Widget tidak muncul?**
1. Cek URL harus `/search?keyword=` atau `/cat.`
2. Reload extension
3. Refresh halaman
4. Tunggu 4-5 detik

### **Data kosong/0?**
1. Scroll ke bawah untuk load produk
2. Refresh halaman
3. Cek Console (F12) untuk error

### **Lihat TROUBLESHOOTING.md** untuk solusi lengkap

---

## 📝 Notes:

- **Mode:** DOM Only (tidak pakai API)
- **Platform:** Chrome only (MV3)
- **Version:** 2.0
- **Status:** Stable ✅

---

## 🤝 Contributing:

1. Fork project
2. Buat branch baru
3. Commit changes
4. Push dan buat Pull Request

---

## 📄 License:

MIT License - Bisa dipakai commercial/personal

---

## 👨‍💻 Developer:

ShopeeIntelligence Platform
Maret 2025

---

**Support:** Lihat dokumentasi di folder ini atau buka issue di GitHub
