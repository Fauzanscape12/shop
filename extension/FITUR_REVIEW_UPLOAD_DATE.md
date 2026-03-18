# Fitur Baru: Review Count & Upload Date ✨

## Apa yang Baru?

Sekarang extension ShopeeMax dapat mengambil:
1. **Jumlah Review/Ulasan** (reviewCount) - JUMLAH PASTI dari API Shopee
2. **Tanggal Upload Produk** (postingDate) - Tanggal PERTAMA produk diupload

## Cara Kerja

### Metode 1: Network Interception (Otomatis & Terbaik)
Extension akan menangkap API detail produk secara otomatis saat:
- Anda membuka halaman detail produk
- Shopee memanggil API detail produk
- Data tersimpan di cache untuk digunakan nanti

**Keuntungan:**
- ✅ Tidak ada request tambahan
- ✅ Data 100% akurat dari Shopee
- ✅ Cepat dan tidak membebani performa

### Metode 2: Manual Fetch (Fallback)
Jika data tidak ada di cache, extension akan:
1. Mengambil 15 produk pertama
2. Fetch detail dari API Shopee secara manual (batch 3 request)
3. Mengupdate data produk dengan informasi lengkap

**API yang digunakan:**
```
https://shopee.co.id/api/v4/product/get_product_detail?itemid={itemid}&shopid={shopid}
```

## Cara Menggunakan

### Langkah 1: Reload Extension
1. Buka `chrome://extensions/`
2. Cari "ShopeeMax Analytics"
3. Klik tombol **Refresh** 🔄

### Langkah 2: Buka Halaman Search
1. Buka `https://shopee.co.id/search?keyword=iphone`
2. Tunggu 4-5 detik untuk widget muncul
3. Scroll ke bawah untuk memastikan semua produk ter-load

### Langkah 3: Cek Data

#### Opsi A: Tunggu Otomatis (5-10 detik)
Extension akan otomatis fetch detail untuk 15 produk pertama.
Lihat di Console (F12) untuk log:

```
[ShopeeMax] 🌐 Fetching product details for 15 products...
[ShopeeMax] 🌐 Fetching product detail: 123456-789012
[ShopeeMax] ✅ Fetched detail for 123456-7890: {
  reviews: 1523,
  created: 15 Jan 2024
}
[ShopeeMax] ✅ Product details loaded. Total with detail: 15
```

#### Opsi B: Klik Produk (Lebih Lengkap)
1. Klik salah satu produk di halaman search
2. Tunggu halaman detail terbuka
3. Kembali ke halaman search (back button)
4. Widget sekarang punya data lengkap untuk produk tersebut

## Debug Data

### Cek Cache di Console

```javascript
// Lihat semua produk dengan detail
console.log(window.capturedProductDetails);

// Lihat ukuran cache (jumlah produk dengan detail)
console.log('Cached details:', window.capturedProductDetails.size);

// Lihat detail spesifik (ganti dengan itemid dan shopid yang benar)
const key = '123456-789012';
console.log(window.capturedProductDetails.get(key));
```

### Manual Fetch (Test API)

```javascript
// Ganti dengan itemid dan shopid asli
const itemid = '123456';
const shopid = '789012';

fetch(`https://shopee.co.id/api/v4/product/get_product_detail?itemid=${itemid}&shopid=${shopid}`)
  .then(r => r.json())
  .then(data => {
    const item = data.data.item;
    console.log('Review Count:', item.cmt_count);
    console.log('Upload Date:', new Date(item.created_time * 1000).toLocaleDateString('id-ID'));
    console.log('Rating:', item.item_rating.rating_star);
    console.log('Sold:', item.historical_sold);
  });
```

## Contoh Output

### Sebelum (Tanpa API)
```
Produk: iPhone 15 Pro Max
Ulasan: -
Diposting: Unknown
Rating: 4.9
```

### Sesudah (Dengan API)
```
Produk: iPhone 15 Pro Max
Ulasan: 1,523  ← DARI API (PASTI)
Diposting: 15 Jan 2024  ← DARI API (PASTI)
Rating: 4.9
```

## Troubleshooting

### Masalah: Review masih 0 atau "-" untuk semua produk

**Solusi:**
1. Cek Console untuk error
2. Pastikan tidak ada error CORS atau network error
3. Coba refresh halaman
4. Klik salah satu produk, lalu kembali

### Masalah: PostingDate masih "Unknown"

**Solusi:**
1. Pastikan API berhasil dipanggil (cek Console)
2. Cek apakah `created_time` ada di response:
```javascript
console.log(window.capturedProductDetails);
```
3. Jika `created_time` = 0, berarti produk lama atau data tidak tersedia

### Masalah: Terlalu lambat

**Solusi:**
Extension saat ini fetch 15 produk pertama. Untuk mempercepat:
- Kurangi jumlah fetch di kode: ubah angka `15` di `fetchMultipleProductDetails(products, 15)`
- Atau klik produk yang ingin dilihat detailnya (otomatis ke-cache)

### Masalah: Rate Limiting / Block

**Solusi:**
Jika Shopee memblokir request:
- Extension sudah ada delay 500ms antar batch (3 request)
- Bisa ditambah delay jika masih kena limit
- Gunakan Metode 1 (klik produk) lebih aman

## Monitoring

### Cek Progress di Console

```
[ShopeeMax] 🌐 Setting up network interception...
[ShopeeMax] ✅ Network interception ready!
[ShopeeMax] 🤖 Starting Smart Product Detection...
[ShopeeMax] ✅ Successfully scraped 45 products from DOM
[ShopeeMax] 🌐 Fetching product details for 15 products...
[ShopeeMax] 🌐 Fetching product detail: 123456-789012
[ShopeeMax] ✅ Fetched detail for 123456-789012
[ShopeeMax] ✅ Finished fetching details. Total cached: 15
[ShopeeMax] ✅ Using API detail for 123456-789012
[ShopeeMax] ⭐ Review from API: 1523
[ShopeeMax] 📅 Date from API: 15 Jan 2024
```

### Cek Data di Widget

1. Buka halaman search
2. Scroll ke bawah untuk menampilkan widget
3. Klik "📋 Detail Lengkap"
4. Lihat kolom "Ulasan" dan "Diposting"

## Technical Details

### Data Structure

```typescript
interface ProductDetail {
  itemid: string;           // Product ID
  shopid: string;           // Shop ID
  cmt_count: number;        // JUMLAH REVIEW (PASTI)
  created_time: number;     // Unix timestamp upload
  historical_sold: number;  // Total terjual historical
  rating_star: number;      // Rating bintang
  rating_count: number;     // Jumlah rating
}
```

### API Endpoint

```
GET https://shopee.co.id/api/v4/product/get_product_detail

Query Parameters:
- itemid: Product ID (dari link: /product-{shopid}-{itemid})
- shopid: Shop ID

Response:
{
  "data": {
    "item": {
      "itemid": "123456",
      "shopid": "789012",
      "cmt_count": 1523,           ← Review count
      "created_time": 1705334400,  ← Upload timestamp
      "historical_sold": 5432,
      "item_rating": {
        "rating_star": 4.9,
        "rating_count": [1523, 1200, ...]
      }
    }
  }
}
```

### Cache Strategy

- Key: `{itemid}-{shopid}`
- Storage: `Map` object di memory
- Lifetime: Selama browser session
- Auto-clean: Tidak ada (persistent sampai refresh)

## Update Terakhir

**Tanggal:** 2025-03-18
**Versi:** 1.1.0
**Fitur:**
- ✅ Network interception untuk product detail API
- ✅ Manual fetch dengan batching (3 paralel, 500ms delay)
- ✅ Auto-fetch untuk 15 produk pertama
- ✅ Cache system untuk menghindari duplikat request
- ✅ Update data otomatis setelah fetch selesai

## Catatan Penting

1. **Rate Limiting:** Shopee Mungkin membatasi request API. Extension sudah di-set:
   - Max 15 produk per halaman
   - 3 request paralel
   - 500ms delay antar batch

2. **Data Accuracy:** Data dari API 100% akurat dari Shopee. Data dari DOM mungkin tidak lengkap.

3. **Fallback:** Jika API gagal, extension tetap menampilkan data dari DOM (reviewCount = 0, postingDate = "Unknown").

4. **Performance:** Fetch detail produk menambah 2-5 detik load time. Worth it untuk data lengkap!
