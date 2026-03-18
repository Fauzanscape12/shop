/**
 * Command Debug untuk Console
 * Copy-paste ini ke Console F12 di halaman Shopee
 */

(function() {
  console.log('═══════════════════════════════════════════════════════');
  console.log('🔍 SHOPEEMAX DEBUG CHECK');
  console.log('═══════════════════════════════════════════════════════\n');

  // 1. Cek apakah extension variables ada
  console.log('📍 CHECK 1: Extension Variables');
  const hasVariables = typeof window.capturedProductDetails !== 'undefined';
  console.log('   window.capturedProductDetails:', hasVariables ? '✅ EXISTS' : '❌ NOT FOUND');

  if (hasVariables) {
    console.log('   Cached products:', window.capturedProductDetails.size);
    console.log('   Cached keys:', Array.from(window.capturedProductDetails.keys()).slice(0, 5));
  }
  console.log('');

  // 2. Cek widget
  console.log('📍 CHECK 2: Widget Status');
  const widget = document.getElementById('shopeemax-search-widget');
  console.log('   Widget element:', widget ? '✅ FOUND' : '❌ NOT FOUND');

  if (widget) {
    const rect = widget.getBoundingClientRect();
    console.log('   Widget visible:', rect.width > 0 && rect.height > 0 ? 'YES' : 'NO');
    console.log('   Widget position:', rect);
    console.log('   Widget content:', widget.textContent?.substring(0, 200));
  } else {
    console.log('   ⚠️ Widget tidak ditemukan di DOM!');
  }
  console.log('');

  // 3. Cek produk di halaman
  console.log('📍 CHECK 3: Products in Page');
  const products = document.querySelectorAll('[data-sqe="item"]');
  console.log('   Products with data-sqe="item":', products.length);

  const productCards = document.querySelectorAll('.col, .shopee-search-item-result__item');
  console.log('   Product cards:', productCards.length);
  console.log('');

  // 4. Cek error logs
  console.log('📍 CHECK 4: Console Logs');
  console.log('   💡 Cek apakah ada tulisan MERAH di atas');
  console.log('   💡 Klik filter "Errors" di console untuk lihat hanya error\n');

  // 5. Cek content scripts
  console.log('📍 CHECK 5: Content Scripts');
  console.log('   URL:', window.location.href);
  console.log('   Ready state:', document.readyState);
  console.log('');

  // 6. Manual test extraction
  console.log('📍 CHECK 6: Manual Extraction Test');
  try {
    const testProduct = products[0];
    if (testProduct) {
      console.log('   Testing first product...');

      // Cek link
      const link = testProduct.querySelector('a');
      console.log('   Has link:', link ? 'YES' : 'NO');
      console.log('   Link href:', link?.href?.substring(0, 100) || 'N/A');

      // Cek gambar
      const img = testProduct.querySelector('img');
      console.log('   Has image:', img ? 'YES' : 'NO');
      console.log('   Image src:', img?.src?.substring(0, 100) || 'N/A');

      // Cek harga
      const text = testProduct.textContent;
      const hasPrice = /Rp\s*[\d.,]+/.test(text || '');
      console.log('   Has price:', hasPrice ? 'YES' : 'NO');
    } else {
      console.log('   ❌ No products found to test');
    }
  } catch (err) {
    console.error('   ❌ Error during test:', err);
  }
  console.log('');

  console.log('═══════════════════════════════════════════════════════');
  console.log('📋 SILAKAN COPY-SELURUH OUTPUT INI DAN KIRIM KE DEVELOPER');
  console.log('═══════════════════════════════════════════════════════\n');

  // Return result
  return {
    variables: hasVariables,
    cachedCount: hasVariables ? window.capturedProductDetails.size : 0,
    widgetFound: !!widget,
    widgetVisible: widget ? widget.getBoundingClientRect().width > 0 : false,
    productsCount: products.length,
    url: window.location.href
  };
})();
