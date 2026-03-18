/**
 * DEBUG SCRIPT untuk ShopeeMax Extension
 * Gunakan script ini untuk mendiagnosa masalah data extraction
 *
 * Cara pakai:
 * 1. Buka halaman Shopee (https://shopee.co.id/search?keyword=kabel data)
 * 2. Buka Console (F12)
 * 3. Copy-paste script ini ke console
 * 4. Lihat output debugging
 */

console.log('='.repeat(60));
console.log('🔍 SHOPEEMAX DEBUG SCRIPT');
console.log('='.repeat(60));

// 1. Cek apakah network interception bekerja
console.log('\n📡 STEP 1: Checking Network Interception...');

// Intercept fetch untuk debugging
const originalFetch = window.fetch;
window.fetch = function(...args: any[]) {
  const [url, options] = args;

  return originalFetch.apply(this, args)
    .then(async (response) => {
      if (typeof url === 'string' && url.includes('shopee.co.id/api/v4/search')) {
        try {
          const clonedResponse = response.clone();
          const data = await clonedResponse.json();

          console.log('✅ API Response detected!');
          console.log('📊 Response structure:', {
            hasData: !!data?.data,
            hasSections: !!data?.data?.sections,
            hasItems: !!data?.data?.items,
            totalItems: data?.data?.items?.length || data?.data?.sections?.length || 0,
            keys: data ? Object.keys(data) : 'none'
          });

          // Cek struktur data
          if (data?.data) {
            let items: any[] = [];

            if (data.data.sections && Array.isArray(data.data.sections)) {
              console.log('📦 Using sections format');
              data.data.sections.forEach((section: any, idx: number) => {
                if (section.data?.item && Array.isArray(section.data.item)) {
                  console.log(`   Section ${idx}: ${section.data.item.length} items`);
                  items = items.concat(section.data.item);
                }
              });
            } else if (data.data.items && Array.isArray(data.data.items)) {
              console.log('📦 Using items array format:', data.data.items.length, 'items');
              items = data.data.items;
            }

            // Analisa 3 produk pertama
            if (items.length > 0) {
              console.log('\n📋 SAMPLE PRODUCTS (First 3):');
              console.log('='.repeat(60));

              items.slice(0, 3).forEach((item: any, idx: number) => {
                const product = item.item_basic || item;

                console.log(`\nProduct ${idx + 1}:`);
                console.log('  ID:', product.itemid);
                console.log('  Shop ID:', product.shopid);
                console.log('  Name:', product.name?.substring(0, 50) + '...');
                console.log('  Shop Name:', product.shop_name || 'MISSING!');
                console.log('  Rating:', product.item_rating?.rating_star || 'MISSING!');
                console.log('  Sold:', product.sold || product.historical_sold || 0);
                console.log('  Price:', product.price);

                // Cek field penting
                const missingFields: string[] = [];
                if (!product.name) missingFields.push('name');
                if (!product.shop_name) missingFields.push('shop_name');
                if (!product.item_rating?.rating_star) missingFields.push('rating');

                if (missingFields.length > 0) {
                  console.log('  ⚠️ MISSING FIELDS:', missingFields.join(', '));
                } else {
                  console.log('  ✅ All fields present');
                }
              });
            } else {
              console.warn('⚠️ No items found in API response!');
            }
          }
        } catch (err) {
          console.error('❌ Error parsing API response:', err);
        }
      }

      return response;
    })
    .catch((error) => {
      return originalFetch.apply(this, args);
    });
};

console.log('✅ Network interception installed!');
console.log('📝 Scroll down halaman Shopee untuk trigger API call...');

// 2. Cek DOM structure
console.log('\n🔍 STEP 2: Checking DOM Structure...');

setTimeout(() => {
  console.log('\n📊 DOM Analysis:');
  console.log('='.repeat(60));

  // Cari product elements
  const productSelectors = [
    '[data-sqe="item"]',
    '.shopee-search-item-result__item',
    '.col-xs-2-4'
  ];

  let foundElements = 0;
  let selectedSelector = '';

  for (const selector of productSelectors) {
    const elements = document.querySelectorAll(selector);
    if (elements.length > 0) {
      console.log(`✅ Found ${elements.length} elements with selector: "${selector}"`);
      foundElements = elements.length;
      selectedSelector = selector;
      break;
    }
  }

  if (foundElements === 0) {
    console.warn('⚠️ No product elements found!');
    return;
  }

  // Analisa 3 produk pertama dari DOM
  const elements = document.querySelectorAll(selectedSelector);
  console.log(`\n📋 SAMPLE DOM PRODUCTS (First 3):`);
  console.log('='.repeat(60));

  elements.forEach((el, idx) => {
    if (idx >= 3) return;

    console.log(`\nDOM Product ${idx + 1}:`);

    // Cari title
    const titleSelectors = ['a[href*="/product-"]', 'h1, h2, h3, h4', '[class*="title"]'];
    let title = 'NOT FOUND';
    for (const sel of titleSelectors) {
      const titleEl = el.querySelector(sel);
      if (titleEl?.textContent) {
        title = titleEl.textContent.substring(0, 50);
        break;
      }
    }
    console.log('  Title:', title);

    // Cari shop name
    const shopSelectors = [
      '.shopee-shopping-rectangle-merchant-name',
      '[class*="shop-name"]',
      '[class*="merchant-name"]'
    ];
    let shopName = 'NOT FOUND';
    for (const sel of shopSelectors) {
      const shopEl = el.querySelector(sel);
      if (shopEl?.textContent) {
        shopName = shopEl.textContent.trim();
        break;
      }
    }
    console.log('  Shop Name:', shopName);

    // Cari rating
    const text = el.textContent || '';
    const ratingMatch = text.match(/(\d\.\d)/);
    console.log('  Rating:', ratingMatch ? ratingMatch[1] : 'NOT FOUND');
  });

}, 3000);

// 3. Instructions
console.log('\n📖 INSTRUCTIONS:');
console.log('='.repeat(60));
console.log('1. Script ini akan meng-intercept semua API calls');
console.log('2. Scroll ke bawah halaman Shopee untuk trigger API');
console.log('3. Lihat output di console untuk detail data');
console.log('4. Bandingkan dengan yang tampil di extension');
console.log('\n⚠️ Jika API data lengkap tapi extension tidak akurat:');
console.log('   → Masalah di data conversion/extraction logic');
console.log('⚠️ Jika API data juga kosong/tidak lengkap:');
console.log('   → Masalah di API interception atau Shopee mengubah response');
console.log('='.repeat(60));
