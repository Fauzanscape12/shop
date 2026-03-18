/**
 * 🔧 SHOP NAME DEBUG SCRIPT
 * Jalankan di Console (F12) saat extension berjalan untuk debug shop name
 *
 * INSTRUKSI:
 * 1. Buka halaman Shopee (category atau search)
 * 2. Buka Console (F12)
 * 3. Paste script ini
 * 4. Lihat output shop name extraction
 */

console.log('='.repeat(70));
console.log('🏪 SHOP NAME DEBUG SCRIPT');
console.log('='.repeat(70));

// Test 1: Cek shop name dari API (jika ada)
console.log('\n📡 STEP 1: Checking API Shop Names...');
if (window.capturedAPIProducts && window.capturedAPIProducts.length > 0) {
  console.log(`✅ Found ${window.capturedAPIProducts.length} API products`);

  console.log('\n📋 Sample Shop Names (First 5):');
  console.log('='.repeat(70));

  window.capturedAPIProducts.slice(0, 5).forEach((p, idx) => {
    const product = p.item_basic || p;
    const rawShopName = product.shop_name || 'MISSING';

    console.log(`\nProduct ${idx + 1}:`);
    console.log('  Raw shop_name:', rawShopName);
    console.log('  shop_name length:', rawShopName.length);
    console.log('  Product name:', product.name?.substring(0, 40) + '...');

    // Cek apakah shop name mengandung unwanted text
    const unwantedPatterns = [
      'Pilih Lokal',
      'Dikirim Dari',
      'RB+',
      'Terjual',
      'Official Store',
      'COD'
    ];

    const foundPatterns = unwantedPatterns.filter(pattern =>
      rawShopName.includes(pattern)
    );

    if (foundPatterns.length > 0) {
      console.warn('  ⚠️ Found unwanted patterns:', foundPatterns.join(', '));
    } else {
      console.log('  ✅ Shop name looks clean');
    }
  });

} else {
  console.warn('⚠️ No API products captured');
}

// Test 2: Cek shop name dari DOM
console.log('\n\n🔍 STEP 2: Checking DOM Shop Names...');
console.log('='.repeat(70));

const productSelectors = [
  '[data-sqe="item"]',
  '.shopee-search-item-result__item',
  '.col-xs-2-4'
];

let productElements = [];
for (const sel of productSelectors) {
  const els = document.querySelectorAll(sel);
  if (els.length > 0) {
    console.log(`✅ Found ${els.length} products with selector: "${sel}"`);
    productElements = Array.from(els).slice(0, 5);  // Test first 5
    break;
  }
}

if (productElements.length > 0) {
  console.log('\n📋 Sample DOM Shop Names (First 3):');
  console.log('='.repeat(70));

  const shopSelectors = [
    '.shopee-shopping-rectangle-merchant-name',
    '[class*="shop-name"]',
    '[class*="merchant-name"]',
    '[class*="store-name"]',
    '.KUmCyy',
    '.Z5IC8',
  ];

  productElements.slice(0, 3).forEach((el, idx) => {
    console.log(`\nDOM Product ${idx + 1}:`);

    // Product title
    const titleEl = el.querySelector('a[href*="/product-"], a[href*="-i."]');
    const title = titleEl?.textContent?.trim().substring(0, 40) || 'NOT FOUND';
    console.log('  Product:', title + '...');

    // Try all shop selectors
    let shopName = 'NOT FOUND';
    let usedSelector = '';

    for (const sel of shopSelectors) {
      const shopEl = el.querySelector(sel);
      if (shopEl) {
        const rawText = shopEl.textContent?.trim() || '';
        if (rawText.length > 2) {
          shopName = rawText;
          usedSelector = sel;
          break;
        }
      }
    }

    console.log('  Shop selector:', usedSelector || 'NONE');
    console.log('  Raw shop text:', shopName);
    console.log('  Shop text length:', shopName.length);

    // Analyze shop name
    if (shopName !== 'NOT FOUND') {
      const issues = [];

      // Check for unwanted patterns
      if (shopName.includes('Pilih Lokal')) issues.push('Contains "Pilih Lokal"');
      if (shopName.includes('Dikirim')) issues.push('Contains "Dikirim"');
      if (shopName.includes('RB+')) issues.push('Contains "RB+"');
      if (shopName.includes('Terjual')) issues.push('Contains "Terjual"');
      if (/\d+\.\d+$/.test(shopName)) issues.push('Ends with rating (e.g., 4.9)');
      if (/\d+$/.test(shopName)) issues.push('Ends with number');

      // Check if too long
      if (shopName.length > 50) issues.push(`Too long (${shopName.length} chars)`);

      // Check if too short
      if (shopName.length < 3) issues.push(`Too short (${shopName.length} chars)`);

      if (issues.length > 0) {
        console.warn('  ⚠️ ISSUES:', issues.join(', '));
      } else {
        console.log('  ✅ Shop name looks OK');
      }

      // Simulate cleaning
      let cleanedShop = shopName;

      // Split at unwanted phrases
      const splitPatterns = ['Pilih Lokal', 'Dikirim Dari', 'RB+', 'Terjual'];
      for (const pattern of splitPatterns) {
        const idx = cleanedShop.indexOf(pattern);
        if (idx > 5) {
          cleanedShop = cleanedShop.substring(0, idx).trim();
          break;
        }
      }

      // Remove unwanted suffixes
      const suffixes = ['Official Store', 'Official', 'Store', 'Shop'];
      for (const suffix of suffixes) {
        if (cleanedShop.endsWith(suffix)) {
          cleanedShop = cleanedShop.substring(0, cleanedShop.length - suffix.length).trim();
        }
      }

      // Remove trailing numbers/ratings
      cleanedShop = cleanedShop.replace(/\s*\d+(\.\d+)?\s*$/, '').trim();
      cleanedShop = cleanedShop.replace(/\s*\+\s*$/, '').trim();

      console.log('  After cleaning:', cleanedShop);

      if (cleanedShop !== shopName) {
        console.log('  ✨ Cleaning applied!');
      }
    }
  });

} else {
  console.warn('⚠️ No DOM products found');
}

// Test 3: Compare API vs DOM
console.log('\n\n📊 STEP 3: Comparing API vs DOM Shop Names...');
console.log('='.repeat(70));

if (window.capturedAPIProducts && window.capturedAPIProducts.length > 0 && productElements.length > 0) {
  console.log('\n📋 Comparison (First Product):');

  const apiProduct = (window.capturedAPIProducts[0].item_basic || window.capturedAPIProducts[0]);
  const apiShop = apiProduct.shop_name || 'MISSING';

  // Get DOM shop
  let domShop = 'NOT FOUND';
  for (const sel of shopSelectors) {
    const shopEl = productElements[0].querySelector(sel);
    if (shopEl) {
      const text = shopEl.textContent?.trim() || '';
      if (text.length > 2) {
        domShop = text;
        break;
      }
    }
  }

  console.log('\n  API Shop Name:', apiShop);
  console.log('  DOM Shop Name:', domShop);

  if (apiShop !== 'MISSING' && domShop !== 'NOT FOUND') {
    const match = apiShop === domShop || domShop.includes(apiShop) || apiShop.includes(domShop);

    if (match) {
      console.log('  ✅ Shop names MATCH!');
    } else {
      console.warn('  ⚠️ Shop names DIFFERENT!');
      console.warn('     → API lebih akurat, gunakan API jika possible');
    }
  }

} else {
  console.log('⚠️ Cannot compare (missing API or DOM data)');
}

// Test 4: Manual shop name finder
console.log('\n\n🔧 STEP 4: Manual Shop Name Finder...');
console.log('='.repeat(70));
console.log('Untuk mencari shop name secara manual:');
console.log('1. Buka tab Elements di DevTools (F12)');
console.log('2. Hover ke produk untuk highlight');
console.log('3. Inspect element dan cari text shop name');
console.log('4. Copy class atau selector yang mengandung shop name');
console.log('5. Report ke developer untuk ditambahkan ke selectors');

console.log('\n' + '='.repeat(70));
console.log('📝 NEXT STEPS:');
console.log('='.repeat(70));
console.log('1. Jika API shop name benar: Masalah di conversion logic');
console.log('2. Jika DOM shop name salah: Perlu tambah selectors');
console.log('3. Jika shop name tercampur text lain: Perlu better cleaning');
console.log('4. Screenshot output ini dan attach ke bug report');
console.log('='.repeat(70));
