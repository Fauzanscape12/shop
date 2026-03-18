/**
 * 🔧 DETAILED SHOP NAME DEBUG - Copy ke Console (F12)
 * Script ini akan menampilkan ALL candidate shop names yang ditemukan
 */

console.log('='.repeat(70));
console.log('🔍 DETAILED SHOP NAME DEBUG');
console.log('='.repeat(70));

// Tunggu extension capture products
setTimeout(function() {
  console.log('\n📡 Analyzing shop name extraction...\n');

  if (window.capturedAPIProducts && window.capturedAPIProducts.length > 0) {
    console.log('✅ Found ' + window.capturedAPIProducts.length + ' API products\n');

    // Analisa 3 produk pertama secara detail
    for (var i = 0; i < Math.min(3, window.capturedAPIProducts.length); i++) {
      var apiProduct = window.capturedAPIProducts[i];
      var product = apiProduct.item_basic || apiProduct;

      console.log('='.repeat(70));
      console.log('PRODUCT ' + (i + 1));
      console.log('='.repeat(70));
      console.log('Item ID:', product.itemid);
      console.log('Shop ID:', product.shopid);
      console.log('Product Name:', product.name);
      console.log('');

      // RAW DATA
      console.log('📦 RAW API DATA:');
      console.log('  shop_name:', product.shop_name || '❌ MISSING');
      console.log('  shop:', product.shop ? 'EXISTS' : 'none');
      console.log('  merchant:', product.merchant ? 'EXISTS' : 'none');
      console.log('  All keys:', Object.keys(product).slice(0, 30).join(', '));
      console.log('');

      // CONVERSION RESULT
      console.log('🔄 CONVERSION RESULT:');

      // Extract shop name seperti extension lakukan
      var shopName = 'Unknown Shop';
      var rawShopName = '';

      if (product.shop_name && typeof product.shop_name === 'string' && product.shop_name.trim().length > 2) {
        rawShopName = product.shop_name.trim();
        shopName = rawShopName.substring(0, 50);
      } else if (product.shop && typeof product.shop === 'object') {
        var nestedShop = product.shop.shop_name || product.shop.name;
        if (nestedShop && nestedShop.length > 2) {
          rawShopName = nestedShop.trim();
          shopName = rawShopName.substring(0, 50);
        }
      }

      console.log('  rawShopName:', rawShopName || 'NOT EXTRACTED');
      console.log('  final shopName:', shopName);
      console.log('');

      // VALIDATION
      console.log('✅ VALIDATION:');
      if (shopName === 'Unknown Shop') {
        console.error('  ❌ Result: UNKNOWN SHOP');
        console.error('  💡 shop_name field tidak ada atau kosong');
      } else {
        console.log('  ✅ Result: ' + shopName);

        // Cek apakah perlu cleaning
        var issues = [];
        if (rawShopName.includes('Pilih Lokal')) issues.push('Contains "Pilih Lokal"');
        if (rawShopName.includes('Dikirim')) issues.push('Contains "Dikirim"');
        if (rawShopName.includes('RB+')) issues.push('Contains "RB+"');
        if (rawShopName.includes('Terjual')) issues.push('Contains "Terjual"');

        if (issues.length > 0) {
          console.warn('  ⚠️ Issues: ' + issues.join(', '));
        } else {
          console.log('  ✅ No issues found');
        }
      }

      console.log('');
    }

    // SUMMARY
    console.log('='.repeat(70));
    console.log('📊 SUMMARY');
    console.log('='.repeat(70));

    var withShopName = 0;
    var withoutShopName = 0;
    var shopExamples = [];

    for (var j = 0; j < window.capturedAPIProducts.length; j++) {
      var p = window.capturedAPIProducts[j].item_basic || window.capturedAPIProducts[j];
      if (p.shop_name && p.shop_name.length > 0) {
        withShopName++;
        if (shopExamples.length < 5) {
          shopExamples.push(p.shop_name);
        }
      } else {
        withoutShopName++;
      }
    }

    console.log('Total products: ' + window.capturedAPIProducts.length);
    console.log('With shop_name field: ' + withShopName);
    console.log('Without shop_name field: ' + withoutShopName);
    console.log('');
    console.log('Sample shop names from API:');
    shopExamples.forEach(function(name, idx) {
      console.log('  ' + (idx + 1) + '. "' + name + '"');
    });

    console.log('');
    console.log('💡 INSTRUCTIONS:');
    console.log('1. Cek "shop_name" di RAW API DATA');
    console.log('2. Bandingkan dengan "final shopName" di CONVERSION RESULT');
    console.log('3. Jika beda → Problem di cleaning logic');
    console.log('4. Jika "shop_name: ❌ MISSING" → Problem di API structure');
    console.log('');

  } else {
    console.warn('⚠️ No API products found!');
    console.warn('💡 Coba:');
    console.warn('   1. Scroll ke bawah halaman');
    console.warn('   2. Refresh halaman');
    console.warn('   3. Tunggu extension load');
  }

  console.log('='.repeat(70));
  console.log('📝 Setelah melihat output di atas:');
  console.log('='.repeat(70));
  console.log('Beri tahu saya:');
  console.log('1. Apa "shop_name" yang ada di RAW API DATA?');
  console.log('2. Apa "final shopName" yang dihasilkan?');
  console.log('3. Apa yang muncul di widget ShopeeMax?');
  console.log('4. Apa yang SEHARUSNYA muncul (manual cek di halaman)?');
  console.log('='.repeat(70));

}, 3000);
