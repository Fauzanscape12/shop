/**
 * 🔧 SIMPLE SHOP NAME TEST - Copy-paste ke Console (F12)
 * Versi sederhana tanpa TypeScript syntax
 */

console.log('='.repeat(70));
console.log('🏪 SIMPLE SHOP NAME TEST');
console.log('='.repeat(70));

// Check API products yang sudah di-capture oleh extension
setTimeout(function() {
  console.log('\n📡 Checking captured API products...\n');

  if (window.capturedAPIProducts && window.capturedAPIProducts.length > 0) {
    console.log('✅ Found ' + window.capturedAPIProducts.length + ' products from API\n');

    var shopNamesFound = 0;
    var shopNamesMissing = 0;
    var uniqueShops = {};

    // Check 10 produk pertama
    for (var i = 0; i < Math.min(10, window.capturedAPIProducts.length); i++) {
      var p = window.capturedAPIProducts[i];
      var product = p.item_basic || p;
      var shopName = product.shop_name;
      var productName = product.name ? product.name.substring(0, 30) + '...' : 'Unknown';

      if (shopName && shopName.length > 0) {
        shopNamesFound++;
        uniqueShops[shopName] = true;
        console.log('  ' + (i + 1) + '. ✅ ' + productName);
        console.log('      Shop: "' + shopName + '"');
      } else {
        shopNamesMissing++;
        console.warn('  ' + (i + 1) + '. ❌ ' + productName);
        console.warn('      Shop: MISSING');
        var keys = Object.keys(product) || [];
        console.warn('      Keys: ' + keys.slice(0, 10).join(', '));
      }
    }

    console.log('\n' + '='.repeat(70));
    console.log('📊 SHOP NAME SUMMARY:');
    console.log('='.repeat(70));
    console.log('✅ With shop name: ' + shopNamesFound + '/10');
    console.log('❌ Missing shop name: ' + shopNamesMissing + '/10');
    console.log('🏪 Unique shops: ' + Object.keys(uniqueShops).length);
    console.log('Shop names: ' + Object.keys(uniqueShops).slice(0, 10).join(', '));

    if (shopNamesFound > 0) {
      console.log('\n✨ SUCCESS! Shop names ADA di API!');
      console.log('💡 Extension SEHARUSNYA menampilkan shop name dengan benar');
      console.log('\n❓ Jika widget masih menunjukkan "Unknown Shop":');
      console.log('   → Masalah di render/conversion logic');
      console.log('   → Lihat Console logs [ShopeeMax] 📦 Product untuk detail');
    } else {
      console.error('\n❌ FAILURE! Tidak ada shop name di API!');
      console.error('💡 Ini berisi Shopee mengubah API structure');
      console.error('💡 Perlu cek Network tab untuk mencari field baru');
    }

    // Simpan hasil
    window.shopNameTestResult = {
      total: window.capturedAPIProducts.length,
      withShopName: shopNamesFound,
      missingShopName: shopNamesMissing,
      uniqueShops: Object.keys(uniqueShops)
    };

  } else {
    console.warn('⚠️ No API products found!');
    console.warn('💡 Coba:');
    console.warn('   1. Scroll ke bawah halaman');
    console.warn('   2. Refresh halaman (F5)');
    console.warn('   3. Tunggu beberapa detik');
    console.warn('\n💡 Jika masih tidak ada:');
    console.warn('   → Cek Network tab (F12 → Network)');
    console.warn('   → Cari request ke /api/v4/search');
    console.warn('   → Klik → Preview → Data → Items');
  }

  console.log('\n' + '='.repeat(70));
  console.log('📋 INSTRUCTIONS:');
  console.log('='.repeat(70));
  console.log('1. Jika shop names found: ✅');
  console.log('   → Lihat widget ShopeeMax untuk mengecek tampilan');
  console.log('2. Jika shop names NOT found: ❌');
  console.log('   → Beri tahu developer untuk perbaikan API structure');
  console.log('3. Untuk cek manual:');
  console.log('   → Buka Network tab → Cari /api/v4/search');
  console.log('   → Preview → Data → Items → [0] → item_basic → shop_name');
  console.log('='.repeat(70));

}, 3000);
