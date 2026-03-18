/**
 * ShopeeMax Widget Debug Script
 * Jalankan di Console browser (F12) saat di halaman Shopee
 */

(function debugWidget() {
  console.log('═══════════════════════════════════════════════════════');
  console.log('🔍 ShopeeMax Widget Debug Tool');
  console.log('═══════════════════════════════════════════════════════\n');

  // 1. Cek Environment
  console.log('📍 STEP 1: Environment Check');
  console.log('URL:', window.location.href);
  console.log('Page Type:', window.location.pathname.includes('/search') ? 'Search Page' :
              window.location.pathname.includes('-cat.') ? 'Category Page' : 'Other');
  console.log('Ready State:', document.readyState);
  console.log('');

  // 2. Cek Extension Loaded
  console.log('📍 STEP 2: Extension Status');
  const hasShopeeMaxLogs = () => {
    const logs = [];
    const originalLog = console.log;
    console.log = function(...args) {
      logs.push(args.join(' '));
      originalLog.apply(console, args);
    };
    return logs.some(log => log.includes('[ShopeeMax]'));
  };

  console.log('Extension Loaded:', document.querySelector('#shopeemax-search-widget') ? '✅ Widget Found' : '❌ Widget Not Found');
  console.log('');

  // 3. Cek Produk di DOM
  console.log('📍 STEP 3: Product Detection');

  const selectors = [
    '[data-sqe="item"]',
    '.shopee-search-item-result__item',
    '.col-xs-2-4',
    'div[class*="shopee-search-item"]',
    'div[class*="col-xs-2"]'
  ];

  let totalProducts = 0;
  let workingSelector = '';

  selectors.forEach(selector => {
    const elements = document.querySelectorAll(selector);
    if (elements.length > 0) {
      console.log(`✅ Selector "${selector}": ${elements.length} elements`);
      if (elements.length > totalProducts) {
        totalProducts = elements.length;
        workingSelector = selector;
      }
    } else {
      console.log(`❌ Selector "${selector}": 0 elements`);
    }
  });

  console.log('\nBest Selector:', workingSelector || 'NONE FOUND');
  console.log('Total Products:', totalProducts);
  console.log('');

  // 4. Cek Injection Points
  console.log('📍 STEP 4: Injection Points');

  const injectionPoints = {
    'Ad Sections': document.querySelectorAll('.KcjGIQ, [data-sqe="ad"], .Toj_vi').length,
    'Product Container': document.querySelector('.shopee-search-item-result__item')?.parentElement ? 'Found' : 'Not Found',
    'Body': document.body ? 'Ready' : 'Not Ready'
  };

  Object.entries(injectionPoints).forEach(([name, status]) => {
    console.log(`${typeof status === 'number' ? `  ${name}: ${status}` : `${name}: ${status}`}`);
  });
  console.log('');

  // 5. Diagnosis
  console.log('📍 STEP 5: Diagnosis');
  console.log('─────────────────────────────────────────────────────');

  let issues = [];
  let solutions = [];

  if (totalProducts === 0) {
    issues.push('❌ No products found in DOM');
    solutions.push('→ Scroll down to load more products');
    solutions.push('→ Refresh the page');
    solutions.push('→ Check if Shopee changed their DOM structure');
  } else {
    console.log('✅ Products detected:', totalProducts);
  }

  if (!document.querySelector('#shopeemax-search-widget')) {
    issues.push('❌ Widget not injected');
    solutions.push('→ Reload the extension in chrome://extensions/');
    solutions.push('→ Check Console for JavaScript errors');
    solutions.push('→ Wait 4-5 seconds for widget to load');
  } else {
    console.log('✅ Widget element exists');
  }

  if (document.readyState !== 'complete') {
    issues.push('⚠️ Page still loading');
    solutions.push('→ Wait for page to fully load');
  }

  if (issues.length === 0) {
    console.log('✅ No issues detected!');
  } else {
    console.log('\nIssues Found:');
    issues.forEach(issue => console.log(issue));
    console.log('\nSolutions:');
    solutions.forEach(solution => console.log(solution));
  }

  console.log('\n─────────────────────────────────────────────────────');

  // 6. Manual Trigger (jika extension berjalan)
  console.log('\n📍 STEP 6: Manual Trigger Test');

  if (totalProducts > 0) {
    console.log('✅ Products available. Widget should appear soon.');
    console.log('   If not, try:');

    console.log('\n1️⃣ Reload Extension:');
    console.log('   - Open chrome://extensions/');
    console.log('   - Find ShopeeMax Analytics');
    console.log('   - Click Refresh button 🔄');

    console.log('\n2️⃣ Reload Page:');
    console.log('   - Press F5 or Ctrl+R');
    console.log('   - Wait 4-5 seconds');

    console.log('\n3️⃣ Check Console Errors:');
    console.log('   - Open Console tab (F12)');
    console.log('   - Look for red error messages');
    console.log('   - Screenshot and report if any');

  } else {
    console.log('❌ No products found. Cannot test widget.');
    console.log('   → Try scrolling down and run this script again');
  }

  console.log('\n═══════════════════════════════════════════════════════');
  console.log('Debug Complete! Copy this output for support.');
  console.log('═══════════════════════════════════════════════════════\n');

  // Return debug info for programmatic use
  return {
    timestamp: new Date().toISOString(),
    url: window.location.href,
    totalProducts,
    workingSelector,
    widgetExists: !!document.querySelector('#shopeemax-search-widget'),
    readyState: document.readyState,
    issues,
    solutions
  };
})();
