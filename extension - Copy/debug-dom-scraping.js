/**
 * 🔍 DOM SCRAPING DEBUG - Copy ke Console (F12)
 * Script ini akan mengecek apakah DOM scraping bekerja
 */

console.log('='.repeat(70));
console.log('🔍 DOM SCRAPING DEBUG');
console.log('='.repeat(70));

// Cari product candidates
const selectors = [
  '[data-sqe="item"]',
  '.shopee-search-item-result__item',
  '.col-xs-2-4.shopee-search-item-result__item'
];

let candidates = [];

for (const selector of selectors) {
  const elements = document.querySelectorAll(selector);
  console.log(`\n📦 Selector "${selector}": ${elements.length} elements`);

  if (elements.length > 0) {
    elements.forEach((el, idx) => {
      const text = el.textContent || '';
      const hasPrice = /Rp\s*[\d.,]+/.test(text);
      const hasImage = el.querySelector('img') !== null;
      const hasLink = el.querySelector('a') !== null;

      console.log(`\n  Element ${idx + 1}:`);
      console.log(`    - Text length: ${text.length}`);
      console.log(`    - Has price: ${hasPrice}`);
      console.log(`    - Has image: ${hasImage}`);
      console.log(`    - Has link: ${hasLink}`);

      // Cek lokasi
      const locationKeywords = ['Jakarta', 'Bandung', 'Surabaya', 'Medan'];
      let foundLocation = 'Unknown';
      for (const city of locationKeywords) {
        if (text.includes(city)) {
          foundLocation = city;
          break;
        }
      }
      console.log(`    - Location: ${foundLocation}`);

      // Cek ad keywords
      const adKeywords = ['Ad', 'Iklan', 'Disponsori', 'Sponsored'];
      let isAd = false;
      for (const keyword of adKeywords) {
        if (text.toLowerCase().includes(keyword.toLowerCase())) {
          isAd = true;
          console.log(`    - Ad detected: ${keyword}`);
          break;
        }
      }

      candidates.push({
        element: el,
        score: hasPrice && hasImage && hasLink ? 100 : 0
      });
    });

    break; // Stop jika ketemu
  }
}

console.log('\n' + '='.repeat(70));
console.log(`📊 TOTAL CANDIDATES: ${candidates.length}`);
console.log('='.repeat(70));

if (candidates.length === 0) {
  console.warn('\n❌ TIDAK ADA PRODUK TERDETEKSI!');
  console.warn('\n💡 Kemungkinan masalah:');
  console.warn('   1. Shopee mengubah struktur DOM');
  console.warn('   2. Selector tidak cocok');
  console.warn('   3. Page belum sepenuhnya loaded');
  console.warn('\n🔧 Coba:');
  console.warn('   1. Scroll ke bawah sampai semua produk muncul');
  console.warn('   2. Refresh halaman (F5)');
  console.warn('   3. Coba halaman category lain');
} else {
  console.log('\n✅ PRODUK TERDETEKSI!');
  console.log(`   Total: ${candidates.length} produk`);
  console.log('\n💡 Jika widget ShopeeMax tidak muncul:');
  console.log('   1. Cek browser console untuk error');
  console.log('   2. Reload extension');
  console.log('   3. Refresh halaman');
}

console.log('\n' + '='.repeat(70));
