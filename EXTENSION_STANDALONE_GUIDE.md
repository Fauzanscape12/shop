# 🚀 ShopeeMax Extension - Standalone Guide

## 🎯 Apa itu ShopeeMax Extension?

**Browser Extension untuk analisis produk Shopee secara REAL-TIME**

Tanpa perlu backend! Semua data tersimpan di browser Anda (localStorage).

---

## ✨ Fitur Utama

### **1. Network Interception** 🎯
- Capture data langsung dari Shopee API
- **100% akurat** - Data lengkap (historical_sold, stock, dll)
- Passive interception - Tidak perlu scroll!

### **2. DOM Scraping (Fallback)** 🔍
- Backup jika API tidak tersedia
- Smart product detection
- Auto-adapt dengan perubahan DOM

### **3. Export CSV** 📥
- Download data langsung ke Excel
- Format Indonesia (Rp 6.100, bukan Rp 6.1 rb)
- Filter otomatis tanpa iklan

### **4. Save & History** 💾
- Simpan data ke localStorage (max 50 searches)
- View history kapan saja
- Export ulang data tersimpan

### **5. Hybrid Approach** 🔄
- Otomatis pakai API (lebih akurat)
- Fallback ke DOM jika gagal
- Badge accuracy indicator

---

## 📦 Cara Install

### **Opsi 1: Development Mode (Recommended)**

#### **1. Install Dependencies**
```bash
cd extension
npm install
```

#### **2. Build Extension**
```bash
npm run build
```

#### **3. Load di Brave/Chrome**

1. Buka browser, ketik: `brave://extensions/` atau `chrome://extensions/`
2. Enable **"Developer mode"** (pojok kanan atas)
3. Klik **"Load unpacked"**
4. Pilih folder: `extension/build/chrome-mv3-dev/`

#### **4. Verify Install**
- Cek apakah extension muncul di list
- Enable extension (toggle ON)
- Refresh halaman Shopee

---

### **Opsi 2: Production Build**

```bash
cd extension

# Build untuk production
npm run build

# Folder output: extension/build/chrome-mv3-prod/
# Load folder ini ke browser
```

---

## 🎮 Cara Penggunaan

### **1. Buka Halaman Shopee**

Kunjungi halaman search Shopee:
```
https://shopee.co.id/search?keyword=kondom
```

Atau halaman kategori:
```
https://shopee.co.id/Elektronik-cat.28
```

### **2. Widget akan Muncul Otomatis**

Widget ShopeeMax akan muncul di bagian atas halaman dengan:

#### **Badge Accuracy:**
- **🎯 API ACCURATE** → Data dari Shopee API (100% akurat)
- **🔍 DOM FALLBACK** → Data dari DOM (backup)

#### **Metrics:**
- 📦 Total Item (tanpa iklan)
- 🛒 Total Penjualan
- 💰 Total Pendapatan
- 📊 Rata-rata Omset
- 📈 Pendapatan 30 Hari
- 📊 Trend Penjualan

### **3. Tombol Aksi**

#### **💾 Simpan**
- Simpan data ke localStorage browser
- Max 50 searches
- Akses kapan saja via "History"

#### **📚 History**
- Lihat semua data tersimpan
- Export ulang
- Hapus data

#### **📥 Export CSV**
- Download data ke Excel
- Format CSV Indonesia (UTF-8 + BOM)
- Nama file: `ShopeeMax_Keyword_YYYYMMDD_HHMMSS.csv`

#### **📋 Detail Lengkap**
- Lihat semua produk dalam tabel
- Sorting berdasarkan rating, harga, sales
- Trend indicators (HOT, TRENDING, STABLE)

---

## 🧪 Testing

### **Test 1: Network Interception**

1. Buka: `https://shopee.co.id/search?keyword=masker`
2. Buka **Console (F12)**
3. Cek log:
   ```
   [ShopeeMax] 🌐 Setting up network interception...
   [ShopeeMax] ✅ Network interception setup complete!
   [ShopeeMax] 🎯 API Response captured!
   [ShopeeMax] 📦 Total API products captured: 45
   ```
4. Widget akan menampilkan: **🎯 API ACCURATE**

### **Test 2: DOM Scraping (Fallback)**

1. Buka halaman Shopee
2. Scroll ke bawah untuk load produk
3. Widget otomatis update data
4. Jika API gagal, badge berubah: **🔍 DOM FALLBACK**

### **Test 3: Save & History**

1. Klik **💾 Simpan**
2. Confirm alert: "✅ Data berhasil disimpan!"
3. Klik **📚 History**
4. Lihat data tersimpan
5. Bisa export ulang atau hapus

### **Test 4: Export CSV**

1. Klik **📥 Export CSV**
2. File otomatis download
3. Buka di Excel
4. Data harus rapi di kolom

---

## 📊 Data yang Di-capture

### **Dari API (Jika tersedia):**
```json
{
  "historical_sold": 1500,  // Total terjual sejak launch ⭐
  "stock": 500,             // Stok tersedia ⭐
  "sold": 389,              // Terjual bulan ini
  "price": 6100,            // Harga (dalam Rupiah)
  "rating": 4.9,            // Rating bintang
  "shop_name": "Toko ABC",  // Nama toko
  "liked_count": 234,       // Jumlah like ⭐
  "cmt_count": 45           // Jumlah komentar ⭐
}
```

### **Dari DOM (Fallback):**
```json
{
  "sold": 389,              // Terjual (dari parsing text)
  "price": 6100,            // Harga (dari DOM)
  "rating": 4.9,            // Rating (dari DOM)
  "shop_name": "Toko ABC",  // Nama toko
}
```

⭐ = Hanya tersedia dari API

---

## 🎯 Tips & Tricks

### **1. Untuk Data Paling Akurat:**
- Tunggu beberapa detik sampai halaman fully loaded
- Cek badge: **🎯 API ACCURATE**
- Jika badge DOM, refresh halaman (F5)

### **2. Untuk Produk Banyak:**
- Scroll ke bawah untuk load lebih banyak
- Widget otomatis update
- Max 50 produk yang di-capture

### **3. Untuk Export Data Bersih:**
- Non-ad products otomatis di-filter
- Iklan tidak di-export
- Data siap untuk analisis Excel

### **4. Untuk History Management:**
- Max 50 searches (otomatis delete yang lama)
- Delete manual tidak perlu
- Clear all jika ingin reset

---

## 🛠️ Troubleshooting

### **Extension tidak muncul?**

**Solusi:**
1. Refresh halaman Shopee (F5)
2. Check extension enabled di `brave://extensions/`
3. Clear cache browser
4. Reload extension (toggle OFF → ON)

### **Widget muncul tapi tidak ada data?**

**Solusi:**
1. Scroll ke bawah untuk load produk
2. Tunggu 2-3 detik untuk DOM load
3. Check console (F12) untuk error logs
4. Refresh halaman (F5)

### **Badge selalu "DOM FALLBACK"?**

**Solusi:**
- Normal jika Shopee mengubah API
- DOM scraping masih bekerja
- Data masih cukup akurat (~70-80%)

### **Export CSV tidak work?**

**Solusi:**
1. Check browser download permissions
2. Allow downloads untuk Shopee
3. Try lagi setelah refresh

### **History tidak muncul?**

**Solusi:**
1. Check localStorage enabled
2. Jangan incognito/private mode
3. Clear cache dan coba lagi

---

## 📈 Performance

| Metric | API Method | DOM Method |
|--------|------------|------------|
| **Speed** | ⚡ Instant | ⚡ Fast |
| **Accuracy** | ✅ 95-100% | ✅ 70-80% |
| **Data Lengkap** | ✅ Yes | ⚠️ Partial |
| **Historical Data** | ✅ Yes | ❌ No |

---

## 🔒 Privacy & Security

### **Data Disimpan:**
- Hanya di localStorage browser Anda
- Tidak dikirim ke server manapun
- 100% offline setelah install

### **Permissions:**
- ❌ Tidak need login
- ❌ Tidak need account
- ❌ Tidak track user
- ✅ Fully local

### **Data yang Di-capture:**
- Product data dari Shopee (public)
- Tidak ada data personal
- Tidak ada login credentials

---

## 🎓 Use Cases

### **1. Product Research**
- Cari produk trending di kategori
- Filter berdasarkan sales, rating, harga
- Identifikasi produk dengan growth potensial

### **2. Competitor Analysis**
- Lihat produk kompetitor
- Bandingkan metric (harga, sales, rating)
- Temukan market gap

### **3. Data Export**
- Export data ke CSV
- Analisis lebih lanjut di Excel
- Buat grafik dan report

### **4. Price Monitoring**
- Save history untuk tracking
- Monitor perubahan harga
- Track sales velocity

---

## 📦 File Structure

```
extension/
├── contents/
│   └── SearchPageAnalytics.tsx   # Main widget
├── build/
│   └── chrome-mv3-dev/           # Load this folder
├── package.json
└── tsconfig.json
```

---

## 🚀 Next Steps

### **Advanced Usage:**

1. **Multiple Keywords**
   - Save history untuk berbagai keyword
   - Bandingkan performance

2. **Category Analysis**
   - Buka halaman kategori
   - Export semua produk

3. **Regular Monitoring**
   - Save data setiap hari
   - Track growth trends

---

## 🆕 Update Terbaru (Version 3.0)

### **Standalone Mode:**
- ✅ Tidak perlu backend running
- ✅ Semua data di localStorage
- ✅ Work offline setelah load

### **New Features:**
- ✅ Network interception
- ✅ History viewer
- ✅ LocalStorage database
- ✅ Export ulang dari history

---

## 📞 Support

Jika ada masalah:
1. Cek console (F12) untuk error logs
2. Refresh halaman (F5)
3. Clear cache browser
4. Reload extension

---

**Made with ❤️ untuk Shopee sellers & researchers**

*Version: 3.0.0 - Standalone Edition*
*Last Updated: Maret 2025*
