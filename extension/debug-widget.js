/**
 * Widget Debug Script - Mendiagnosa kenapa widget tidak muncul
 */

(function debugWidget() {
  console.log('═══════════════════════════════════════════════════════');
  console.log('🔍 ShopeeMax Widget Debug');
  console.log('═══════════════════════════════════════════════════════\n');

  // 1. Cek apakah extension script ter-load
  console.log('📍 STEP 1: Extension Script Status');
  const scripts = Array.from(document.querySelectorAll('script'));
  const shopeeMaxScript = scripts.find(s => {
    const src = s.getAttribute('src');
    return src && src.includes('SearchPageAnalytics');
  });

  if (shopeeMaxScript) {
    console.log('✅ Extension script LOADED');
    console.log('   Source:', shopeeMaxScript.getAttribute('src'));
  } else {
    console.log('❌ Extension script NOT LOADED');
    console.log('   💡 Buka chrome://extensions/ dan reload extension');
  }

  console.log('');

  // 2. Cek log ShopeeMax di console
  console.log('📍 STEP 2: Console Log Check');
  console.log('💡 Scroll ke atas di Console untuk cari log "[ShopeeMax]"');
  console.log('💡 Seharusnya ada log seperti:');
  console.log('   [ShopeeMax] 🔌 DOM-only mode initialized');
  console.log('   [ShopeeMax] 🌐 Setting up network interception...');
  console.log('   [ShopeeMax] 🤖 Starting Smart Product Detection...');

  // Cek apakah ada log error (manual check)
  console.log('\n💡 Jika ada tulisan MERAH di Console, screenshot dan kirim ke saya!\n');

  // 3. Cek elemen widget
  console.log('📍 STEP 3: Widget Element Check');
  const widget = document.getElementById('shopeemax-search-widget');
  const widgetContainer = document.querySelector('.shopeemax-widget-container');

  if (widget || widgetContainer) {
    console.log('✅ Widget element FOUND!');
    if (widget) console.log('   ID: shopeemax-search-widget');
    if (widgetContainer) console.log('   Class: shopeemax-widget-container');

    // Cek visibility
    const rect = widget?.getBoundingClientRect() || widgetContainer?.getBoundingClientRect();
    if (rect) {
      console.log(`   Position: x=${rect.x}, y=${rect.y}`);
      console.log(`   Size: ${rect.width}x${rect.height}`);
      console.log(`   Visible: ${rect.width > 0 && rect.height > 0 ? 'YES' : 'NO (hidden)'}`);
    }
  } else {
    console.log('❌ Widget element NOT FOUND');
    console.log('   💡 Widget belum ter-inject ke DOM');
  }

  console.log('');

  // 4. Cek produk yang ter-scrape
  console.log('📍 STEP 4: Product Scrape Check');
  const productSelectors = [
    '[data-sqe="item"]',
    '.shopee-search-item-result__item',
    '.col-xs-2-4'
  ];

  let productCount = 0;
  productSelectors.forEach(selector => {
    const count = document.querySelectorAll(selector).length;
    if (count > 0) {
      console.log(`✅ ${selector}: ${count} products`);
      productCount = Math.max(productCount, count);
    }
  });

  if (productCount === 0) {
    console.log('❌ No products found');
    console.log('   💡 Scroll ke bawah untuk load produk');
  } else {
    console.log(`\n✅ Total products: ${productCount}`);
  }

  console.log('');

  // 5. Cek injection points
  console.log('📍 STEP 5: Injection Point Check');

  const injectionPoints = {
    'Ad Sections': document.querySelectorAll('.KcjGIQ, [data-sqe="ad"], .Toj_vi').length,
    'Product Container': document.querySelector('.shopee-search-item-result__item')?.parentElement ? 'Found' : 'Not Found',
    'Body Ready': document.body ? 'Ready' : 'Not Ready',
  };

  Object.entries(injectionPoints).forEach(([name, status]) => {
    console.log(`${name}: ${status}`);
  });

  console.log('');

  // 6. Diagnosis & Solusi
  console.log('═══════════════════════════════════════════════════════');
  console.log('📋 DIAGNOSIS & SOLUSI');
  console.log('═══════════════════════════════════════════════════════\n');

  const issues = [];
  const solutions = [];

  if (!shopeeMaxScript) {
    issues.push('❌ Extension script not loaded');
    solutions.push('→ Buka chrome://extensions/');
    solutions.push('→ Cari "ShopeeMax Analytics"');
    solutions.push('→ Klik tombol Refresh 🔄');
    solutions.push('→ Refresh halaman Shopee (F5)');
  }

  if (!widget && !widgetContainer) {
    issues.push('❌ Widget not injected');
    solutions.push('→ Tunggu 5-10 detik setelah load halaman');
    solutions.push('→ Scroll ke bawah');
    solutions.push('→ Cek Console untuk error (tulisan merah)');
    solutions.push('→ Screenshot error dan kirim ke saya');
  }

  if (productCount === 0) {
    issues.push('❌ No products found');
    solutions.push('→ Scroll ke bawah untuk load produk');
    solutions.push('→ Tunggu sampai produk muncul');
  }

  if (issues.length === 0) {
    console.log('✅ Tidak ada masalah terdeteksi!');
    console.log('\nJika widget masih tidak muncul:');
    console.log('  1. Cek apakah widget tertutup elemen lain (z-index)');
    console.log('  2. Coba refresh halaman (F5)');
    console.log('  3. Coba navigasi ke halaman search lain');
  } else {
    console.log('Masalah yang ditemukan:');
    issues.forEach(issue => console.log(issue));

    console.log('\nSolusi:');
    solutions.forEach(solution => console.log(solution));
  }

  console.log('\n═══════════════════════════════════════════════════════\n');

  // Return debug info
  return {
    scriptLoaded: !!shopeeMaxScript,
    widgetExists: !!(widget || widgetContainer),
    productCount,
    injectionPoints
  };
})();
