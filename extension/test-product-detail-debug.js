/**
 * Shopee Environment Debug Script
 * Untuk mendiagnosa kenapa extension tidak bekerja
 */

(function debugShopeeEnvironment() {
  console.log('═══════════════════════════════════════════════════════');
  console.log('🔍 ShopeeMax Environment Debug');
  console.log('═══════════════════════════════════════════════════════\n');

  // 1. Cek URL
  console.log('📍 STEP 1: URL Check');
  console.log('Current URL:', window.location.href);
  console.log('Pathname:', window.location.pathname);
  console.log('Is Shopee:', window.location.hostname.includes('shopee.co.id') ? '✅ YES' : '❌ NO');
  console.log('');

  // 2. Cek tipe halaman
  console.log('📍 STEP 2: Page Type');
  const isSearchPage = window.location.pathname.includes('/search');
  const isCategoryPage = window.location.pathname.includes('-cat.') || window.location.pathname.includes('all_categories');
  const isProductPage = window.location.pathname.includes('/product-');

  console.log('Search Page:', isSearchPage ? '✅ YES' : '❌ NO');
  console.log('Category Page:', isCategoryPage ? '✅ YES' : '❌ NO');
  console.log('Product Page:', isProductPage ? '✅ YES' : '❌ NO');
  console.log('');

  // 3. Cek elemen produk di DOM
  console.log('📍 STEP 3: DOM Product Detection');

  const selectors = {
    'Product Links (a[href*="/product-"])': 'a[href*="/product-"]',
    'Data Attribute Items': '[data-sqe="item"]',
    'Search Item Results': '.shopee-search-item-result__item',
    'Col Products': '.col-xs-2-4',
    'All Anchor Tags': 'a',
  };

  const results = {};

  Object.entries(selectors).forEach(([name, selector]) => {
    const elements = document.querySelectorAll(selector);
    results[name] = elements.length;
    console.log(`${name}:`);
    console.log(`  Count: ${elements.length}`);

    if (elements.length > 0 && elements.length <= 5) {
      console.log(`  Samples:`);
      Array.from(elements).slice(0, 3).forEach((el, i) => {
        if (selector === 'a') {
          console.log(`    ${i + 1}. ${el.getAttribute('href')?.substring(0, 60)}...`);
        } else {
          console.log(`    ${i + 1}. ${el.textContent?.substring(0, 60)}...`);
        }
      });
    }
    console.log('');
  });

  // 4. Cek apakah extension berjalan
  console.log('📍 STEP 4: Extension Status');
  const widgetExists = document.getElementById('shopeemax-search-widget');
  console.log('Widget Element:', widgetExists ? '✅ FOUND' : '❌ NOT FOUND');

  const hasShopeeMaxLogs = performance.getEntriesByType('resource').some(
    entry => entry.name.includes('shopeemax') || entry.name.includes('SearchPageAnalytics')
  );
  console.log('Extension Loaded:', hasShopeeMaxLogs ? '✅ YES' : '❌ UNKNOWN');
  console.log('');

  // 5. Cari link produk dengan berbagai cara
  console.log('📍 STEP 5: Advanced Link Detection');

  let foundLinks = [];

  // Method 1: Standard selector
  foundLinks = Array.from(document.querySelectorAll('a[href*="/product-"]'));
  console.log(`Method 1 (a[href*="/product-"]): ${foundLinks.length} links`);

  // Method 2: Cari semua anchor dengan angka
  if (foundLinks.length === 0) {
    const allAnchors = document.querySelectorAll('a[href]');
    foundLinks = Array.from(allAnchors).filter(a => {
      const href = a.getAttribute('href');
      return href && href.match(/product-\d+-\d+/);
    });
    console.log(`Method 2 (pattern matching): ${foundLinks.length} links`);
  }

  // Method 3: Cari di data-sqe item
  if (foundLinks.length === 0) {
    const items = document.querySelectorAll('[data-sqe="item"]');
    console.log(`Method 3: Found ${items.length} data-sqe items`);

    items.forEach(item => {
      const links = item.querySelectorAll('a[href]');
      links.forEach(link => {
        const href = link.getAttribute('href');
        if (href && href.match(/\d{5,}/)) {
          foundLinks.push(link);
        }
      });
    });
    console.log(`Method 3 result: ${foundLinks.length} potential links`);
  }

  console.log('');

  // 6. Jika ketemu link, extract info
  if (foundLinks.length > 0) {
    console.log('🎉 SUCCESS! Found product links!');
    console.log('═══════════════════════════════════════════════════════\n');

    const products = foundLinks.slice(0, 5).map(link => {
      const href = link.getAttribute('href');
      const match = href?.match(/product-(\d+)-(\d+)/);
      if (match) {
        return {
          shopid: match[1],
          itemid: match[2],
          link: href
        };
      }
      return null;
    }).filter(Boolean);

    console.log('Sample Products (max 5):');
    products.forEach((p, i) => {
      console.log(`\n  ${i + 1}. ItemID: ${p.itemid}`);
      console.log(`     ShopID: ${p.shopid}`);
      console.log(`     Link: ${p.link}`);
    });

    console.log('\n═══════════════════════════════════════════════════════');
    console.log('✅ Environment is GOOD for API testing!');
    console.log('💡 You can now run the product detail API test script');
    console.log('═══════════════════════════════════════════════════════');

    // Return products untuk use lanjutan
    return { success: true, products };

  } else {
    console.log('❌ FAILED! No product links found!');
    console.log('═══════════════════════════════════════════════════════\n');

    console.log('Possible reasons:');
    console.log('  1. You are not on a Shopee search/category page');
    console.log('  2. Products have not loaded yet (try scrolling down)');
    console.log('  3. Shopee changed their DOM structure');
    console.log('  4. You are on a product detail page, not search page');
    console.log('');

    console.log('Solutions:');
    console.log('  1. Go to: https://shopee.co.id/search?keyword=iphone');
    console.log('  2. Wait for page to fully load');
    console.log('  3. Scroll down to load products');
    console.log('  4. Run this script again');
    console.log('  5. Or check if widget is visible on the page');
    console.log('');

    // Cek tampilan halaman
    console.log('Page Info:');
    console.log('  Title:', document.title);
    console.log('  Body preview:', document.body?.innerText?.substring(0, 200));

    console.log('\n═══════════════════════════════════════════════════════');

    return { success: false, products: [] };
  }
})();
