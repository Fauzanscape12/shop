/**
 * Quick Extension Check - Aman dari Error
 */

(function checkExtension() {
  console.log('═══════════════════════════════════════════════════════');
  console.log('🔍 ShopeeMax Extension Quick Check');
  console.log('═══════════════════════════════════════════════════════\n');

  // 1. Cek apakah extension ter-load
  console.log('📍 STEP 1: Extension Status');

  const hasShopeeMaxVars = typeof window !== 'undefined' &&
    'capturedProductDetails' in window;

  if (hasShopeeMaxVars) {
    console.log('✅ Extension variables FOUND');
    console.log('   capturedProductDetails:', window.capturedProductDetails);
  } else {
    console.log('❌ Extension variables NOT FOUND');
    console.log('   💡 Extension belum ter-load dengan benar');
  }

  console.log('');

  // 2. Cek widget
  console.log('📍 STEP 2: Widget Status');

  const widget = document.getElementById('shopeemax-search-widget');
  if (widget) {
    console.log('✅ Widget FOUND');
    console.log('   Visible:', widget.offsetWidth > 0 && widget.offsetHeight > 0 ? 'YES' : 'NO (hidden)');
  } else {
    console.log('❌ Widget NOT FOUND');
    console.log('   💡 Widget belum ter-inject');
  }

  console.log('');

  // 3. Cek log ShopeeMax
  console.log('📍 STEP 3: Console Log Check');
  console.log('💡 Scroll ke atas di Console dan cari log:');
  console.log('   "[ShopeeMax] 🌐 Setting up network interception..."');
  console.log('   "[ShopeeMax] ✅ Network interception setup complete!"');
  console.log('');
  console.log('Jika TIDAK ADA log tersebut:');
  console.log('   1. Buka chrome://extensions/');
  console.log('   2. Cari "ShopeeMax Analytics"');
  console.log('   3. Klik Refresh 🔄');
  console.log('   4. Refresh halaman Shopee (F5)');
  console.log('   5. Tunggu 5-10 detik');

  console.log('\n═══════════════════════════════════════════════════════\n');

  // 4. Cek produk
  console.log('📍 STEP 4: Product Check');
  const products = document.querySelectorAll('[data-sqe="item"]');
  console.log(`Products found: ${products.length}`);

  if (products.length === 0) {
    console.log('💡 Scroll ke bawah untuk load produk');
  }

  console.log('\n═══════════════════════════════════════════════════════\n');

  // 5. Diagnosis
  console.log('📋 DIAGNOSIS:\n');

  if (!hasShopeeMaxVars) {
    console.log('❌ Extension tidak ter-load');
    console.log('\nSolusi:');
    console.log('   1. chrome://extensions/');
    console.log('   2. Cari "ShopeeMax Analytics"');
    console.log('   3. Klik Refresh 🔄');
    console.log('   4. Pastikan ON (biru)');
    console.log('   5. Refresh halaman (F5)');
  } else if (!widget) {
    console.log('⚠️ Extension ter-load tapi widget tidak muncul');
    console.log('\nKemungkinan:');
    console.log('   1. Masih loading (tunggu 5-10 detik)');
    console.log('   2. Ada error di Console (cek tulisan merah)');
    console.log('   3. Produk belum ter-scrape');
  } else {
    console.log('✅ Extension berjalan!');
    if (window.capturedProductDetails && window.capturedProductDetails.size > 0) {
      console.log(`✅ Ada ${window.capturedProductDetails.size} produk dengan detail`);
    } else {
      console.log('⚠️ Belum ada data detail produk');
      console.log('   💡 Klik produk untuk capture data');
    }
  }

  console.log('\n═══════════════════════════════════════════════════════\n');

  // Return info
  return {
    extensionLoaded: hasShopeeMaxVars,
    widgetExists: !!widget,
    productCount: products.length,
    cachedCount: hasShopeeMaxVars && window.capturedProductDetails ? window.capturedProductDetails.size : 0
  };
})();
