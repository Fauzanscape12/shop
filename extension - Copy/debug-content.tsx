/**
 * DEBUG SCRIPT untuk ShopeeMax
 * Script ini akan membantu mendiagnosis mengapa extension tidak berjalan
 *
 * Cara pakai:
 * 1. Buka halaman Shopee (https://shopee.co.id/search?keyword=test)
 * 2. Buka Console (F12)
 * 3. Copy-paste isi fungsi checkExtensionStatus ini ke console
 * 4. Jalankan checkExtensionStatus()
 */

// ============== SCRIPT UNTUK DIPASTE DI CONSOLE SHOPEE ==============

const checkExtensionStatus = () => {
  console.log('🔍 ShopeeMax Debug Tool');
  console.log('========================\n');

  const results = {
    pageURL: window.location.href,
    extensionLoaded: false,
    contentScriptInjected: false,
    widgetFound: false,
    productSelectors: {} as Record<string, number>,
    errors: [] as string[],
  };

  // 1. Cek apakah extension script ter-load
  console.log('1️⃣ Mengecek Extension Script...');
  const scripts = Array.from(document.querySelectorAll('script'));
  const extensionScript = scripts.some(s =>
    s.src.includes('chrome-extension') ||
    s.src.includes('moz-extension')
  );
  results.extensionLoaded = extensionScript;
  console.log(`   ${extensionScript ? '✅' : '❌'} Extension script: ${extensionScript ? 'Terdeteksi' : 'Tidak terdeteksi'}`);

  // 2. Cek apakah widget ShopeeMax ada di DOM
  console.log('\n2️⃣ Mengecek Widget...');
  const widget = document.getElementById('shopeemax-search-widget');
  const widgetContainer = document.querySelector('.shopeemax-widget-container');
  results.widgetFound = !!(widget || widgetContainer);
  console.log(`   ${widget ? '✅' : '❌'} Widget element: ${widget ? 'Ditemukan' : 'Tidak ditemukan'}`);
  console.log(`   ${widgetContainer ? '✅' : '❌'} Widget container: ${widgetContainer ? 'Ditemukan' : 'Tidak ditemukan'}`);

  // 3. Cek selector produk
  console.log('\n3️⃣ Mengecek Selector Produk...');
  const selectors = [
    '.shopee-search-item-result__item',
    '[data-sqe="item"]',
    '.col-xs-2-4',
    '.shopee-item-card',
    '[class*="item-card"]',
    '[class*="search-item"]',
  ];

  for (const selector of selectors) {
    try {
      const elements = document.querySelectorAll(selector);
      results.productSelectors[selector] = elements.length;
      console.log(`   ${elements.length > 0 ? '✅' : '❌'} "${selector}": ${elements.length} elements`);
    } catch (e) {
      results.errors.push(`Selector error: ${selector}`);
      console.log(`   ⚠️ "${selector}": Error - ${(e as Error).message}`);
    }
  }

  // 4. Cek ad sections
  console.log('\n4️⃣ Mengecek Ad Sections (untuk widget injection)...');
  const adSelectors = [
    '.KcjGIQ',
    '[data-sqe="ad"]',
    '.Toj_vi',
  ];

  for (const selector of adSelectors) {
    try {
      const elements = document.querySelectorAll(selector);
      console.log(`   ${elements.length > 0 ? '✅' : '❌'} "${selector}": ${elements.length} elements`);
    } catch (e) {
      console.log(`   ⚠️ "${selector}": Error - ${(e as Error).message}`);
    }
  }

  // 5. Cek apakah produk bisa di-scrape
  console.log('\n5️⃣ Test Scraping Produk...');
  try {
    // Cari elemen produk
    let productElements: NodeListOf<Element> | null = null;
    for (const selector of selectors) {
      const elements = document.querySelectorAll(selector);
      if (elements.length > 0) {
        productElements = elements;
        console.log(`   ✅ Menggunakan selector: ${selector}`);
        break;
      }
    }

    if (!productElements || productElements.length === 0) {
      console.log('   ❌ Tidak ada elemen produk yang ditemukan!');
      results.errors.push('No product elements found');
    } else {
      console.log(`   ✅ Ditemukan ${productElements.length} elemen produk`);

      // Test scrape 3 produk pertama
      let successCount = 0;
      const testCount = Math.min(3, productElements.length);

      for (let i = 0; i < testCount; i++) {
        const element = productElements[i];
        const text = element.textContent || '';

        // Cek harga
        const priceMatch = text.match(/Rp\s*([\d.,]+)\s*/);
        const hasPrice = !!priceMatch;

        // Cek title
        const linkEl = element.querySelector('a');
        const title = linkEl?.getAttribute('title') || linkEl?.textContent?.trim() || '';
        const hasTitle = title.length > 5;

        if (hasPrice && hasTitle) {
          successCount++;
          console.log(`   ✅ Produk ${i + 1}: Title="${title.substring(0, 30)}...", Price=${priceMatch[1]}`);
        } else {
          console.log(`   ❌ Produk ${i + 1}: hasPrice=${hasPrice}, hasTitle=${hasTitle}`);
        }
      }

      console.log(`   📊 Hasil: ${successCount}/${testCount} produk berhasil di-scrape`);
    }
  } catch (e) {
    results.errors.push(`Scraping error: ${(e as Error).message}`);
    console.log(`   ❌ Error saat scraping: ${(e as Error).message}`);
  }

  // 6. Cek Console Messages
  console.log('\n6️⃣ Mengecek Console Messages...');
  console.log('   ℹ️  Cari pesan dengan prefix "[ShopeeMax]" di console...');
  console.log('   💡 Jika tidak ada, content script mungkin tidak ter-inject');

  // 7. Cek storage
  console.log('\n7️⃣ Mengecek Chrome Storage...');
  if (typeof chrome !== 'undefined' && chrome.storage) {
    chrome.storage.local.get(null, (data) => {
      console.log('   ✅ Chrome storage tersedia');
      console.log('   📦 Storage data:', data);
    });
  } else {
    console.log('   ❌ Chrome storage tidak tersedia');
  }

  // 8. Summary
  console.log('\n📋 SUMMARY:');
  console.log('========================');
  console.log(`Page URL: ${results.pageURL}`);
  console.log(`Extension Loaded: ${results.extensionLoaded ? '✅' : '❌'}`);
  console.log(`Widget Found: ${results.widgetFound ? '✅' : '❌'}`);
  console.log(`\nProduct Selectors:`);
  Object.entries(results.productSelectors).forEach(([sel, count]) => {
    console.log(`  - ${sel}: ${count} elements`);
  });
  if (results.errors.length > 0) {
    console.log(`\n⚠️ Errors:`);
    results.errors.forEach((err, i) => {
      console.log(`  ${i + 1}. ${err}`);
    });
  }

  console.log('\n💡 REKOMENDASI PERBAIKAN:');

  if (!results.widgetFound) {
    console.log('   1. Widget tidak ditemukan - cek console untuk error');
    console.log('   2. Pastikan content script sudah ter-inject');
    console.log('   3. Coba refresh halaman (F5)');
  }

  if (Object.values(results.productSelectors).every(v => v === 0)) {
    console.log('   1. Tidak ada elemen produk yang ditemukan!');
    console.log('   2. Halaman mungkin belum sepenuhnya dimuat');
    console.log('   3. Shopee mungkin mengubah struktur DOM');
    console.log('   4. Coba scroll ke bawah dulu untuk lazy-load produk');
  }

  if (results.errors.length > 0) {
    console.log('   Ada error yang terjadi - cek detail di atas');
  }

  console.log('\n✨ Selesai! Copy hasil ini untuk melaporkan issue.\n');

  return results;
};

// Jalankan otomatis jika di-console
console.log('🔍 ShopeeMax Debug Tool Loaded');
console.log('💡 Jalankan checkExtensionStatus() untuk memulai diagnostics');

export default checkExtensionStatus;
