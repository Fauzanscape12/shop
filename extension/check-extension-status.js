/**
 * Cek Status Extension ShopeeMax
 */

(function checkExtensionStatus() {
  console.log('═══════════════════════════════════════════════════════');
  console.log('🔍 ShopeeMax Extension Status Check');
  console.log('═══════════════════════════════════════════════════════\n');

  // 1. Cek apakah ada log ShopeeMax di console
  console.log('📍 STEP 1: Check Console Logs');
  console.log('💡 Buka tab Console dan cari log "[ShopeeMax]"');
  console.log('💡 Scroll ke atas untuk melihat log saat load halaman\n');

  // 2. Cek script tag extension
  console.log('📍 STEP 2: Check Loaded Scripts');
  const scripts = Array.from(document.querySelectorAll('script'));
  const shopeeMaxScripts = scripts.filter(s => {
    const src = s.getAttribute('src');
    return src && (src.includes('shopeemax') || src.includes('SearchPageAnalytics'));
  });

  if (shopeeMaxScripts.length > 0) {
    console.log('✅ ShopeeMax scripts found:', shopeeMaxScripts.length);
    shopeeMaxScripts.forEach(s => {
      console.log('   -', s.getAttribute('src'));
    });
  } else {
    console.log('❌ No ShopeeMax scripts found');
    console.log('💡 Extension mungkin tidak ter-load!');
  }

  console.log('');

  // 3. Cek elemen widget
  console.log('📍 STEP 3: Check Widget Element');
  const widget = document.getElementById('shopeemax-search-widget');
  if (widget) {
    console.log('✅ Widget element FOUND');
    console.log('   HTML:', widget.outerHTML.substring(0, 200));
  } else {
    console.log('❌ Widget element NOT FOUND');
    console.log('💡 Widget belum ter-inject ke DOM');
  }

  console.log('');

  // 4. Cek global variables (jika ada)
  console.log('📍 STEP 4: Check Global Variables');
  const globals = ['capturedAPIProducts', 'capturedProductDetails', 'shopeemax'];
  let foundGlobals = [];

  globals.forEach(g => {
    if (typeof window !== 'undefined' && g in window) {
      console.log(`✅ window.${g} exists`);
      foundGlobals.push(g);
    }
  });

  if (foundGlobals.length === 0) {
    console.log('❌ No global variables found');
    console.log('💡 Extension belum diinisialisasi');
  }

  console.log('');

  // 5. Diagnosis
  console.log('═══════════════════════════════════════════════════════');
  console.log('📋 DIAGNOSIS');
  console.log('═══════════════════════════════════════════════════════\n');

  if (shopeeMaxScripts.length === 0) {
    console.log('❌ EXTENSION NOT LOADED');
    console.log('\nSolusi:');
    console.log('  1. Buka chrome://extensions/');
    console.log('  2. Cari "ShopeeMax Analytics"');
    console.log('  3. Klik tombol Refresh 🔄');
    console.log('  4. Pastikan extension ENABLED');
    console.log('  5. Reload halaman Shopee (F5)');
  } else if (!widget) {
    console.log('⚠️ EXTENSION LOADED BUT WIDGET NOT INJECTED');
    console.log('\nKemungkinan:');
    console.log('  1. Masih dalam proses loading (tunggu 4-5 detik)');
    console.log('  2. Error di JavaScript (cek Console untuk error merah)');
    console.log('  3. Selector produk tidak ditemukan');
    console.log('\nSolusi:');
    console.log('  1. Tunggu 5-10 detik');
    console.log('  2. Scroll ke bawah');
    console.log('  3. Cek Console untuk error');
  } else {
    console.log('✅ EXTENSION RUNNING!');
    console.log('Widget seharusnya visible di halaman.');
  }

  console.log('\n═══════════════════════════════════════════════════════\n');
})();
