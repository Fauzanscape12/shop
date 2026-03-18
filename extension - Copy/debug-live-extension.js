/**
 * 🔧 DEBUG SCRIPT - Jalankan di Console saat extension berjalan
 *
 * INSTRUKSI:
 * 1. Buka https://shopee.co.id/search?keyword=kabel data
 * 2. Tunggu ShopeeMax widget muncul
 * 3. Buka Console (F12)
 * 4. Paste script ini
 * 5. Lihat output debugging
 */

console.log('='.repeat(70));
console.log('🔍 SHOPEEMAX LIVE DEBUG');
console.log('='.repeat(70));

// 1. Cek apakah network products tercapture
console.log('\n📡 STEP 1: Checking Captured API Products...');
console.log('Total captured products:', window.capturedAPIProducts?.length || 0);

if (window.capturedAPIProducts && window.capturedAPIProducts.length > 0) {
  console.log('✅ API products captured!');

  console.log('\n📋 SAMPLE: First 3 Raw Products:');
  console.log('='.repeat(70));

  window.capturedAPIProducts.slice(0, 3).forEach((p, idx) => {
    console.log(`\nProduct ${idx + 1}:`);
    console.log('  Keys:', Object.keys(p));
    console.log('  itemid:', p.itemid);
    console.log('  shopid:', p.shopid);
    console.log('  name:', p.name?.substring(0, 50) + '...');
    console.log('  name length:', p.name?.length || 0);
    console.log('  shop_name:', p.shop_name || '❌ MISSING');
    console.log('  rating:', p.item_rating?.rating_star || '❌ MISSING');
    console.log('  sold:', p.historical_sold || p.sold || 0);

    // Cek structure issue
    const hasItemBasic = !p.itemid;  // jika tidak ada itemid, mungkin ini container

    if (hasItemBasic) {
      console.warn('  ⚠️ This might be a container, not item_basic!');
      console.log('  Trying to access item_basic...', p.item_basic?.name);
    }
  });

  // Test conversion function
  console.log('\n🔄 STEP 2: Testing Conversion Function...');
  console.log('='.repeat(70));

  function testConversion(apiProduct, index) {
    // Pastikan kita ambil dari item_basic jika ada
    const product = apiProduct.item_basic || apiProduct;

    console.log(`\nConverting Product ${index + 1}:`);
    console.log('  Source:', apiProduct.item_basic ? 'item_basic object' : 'direct object');

    // Extract fields
    const name = product.name || '';
    const shopName = product.shop_name || 'Unknown Shop';
    const rating = product.item_rating?.rating_star || 0;

    console.log('  Extracted name:', name.substring(0, 50));
    console.log('  Extracted shopName:', shopName);
    console.log('  Extracted rating:', rating);

    // Validation
    const issues = [];
    if (name.length < 10) issues.push(`Name too short (${name.length} chars)`);
    if (shopName === 'Unknown Shop') issues.push('Shop name missing');
    if (rating === 0) issues.push('Rating is 0');

    if (issues.length > 0) {
      console.error('  ❌ ISSUES:', issues.join(', '));
    } else {
      console.log('  ✅ Conversion OK!');
    }

    return {
      id: `test-${product.itemid}`,
      title: name,
      shopName: shopName,
      rating: rating
    };
  }

  // Test first 3
  const converted = window.capturedAPIProducts.slice(0, 3).map((p, i) => testConversion(p, i));

  // Compare with expected
  console.log('\n📊 STEP 3: Comparing with Expected Data...');
  console.log('='.repeat(70));

  console.log('\nEXPECTED (from network.txt):');
  console.log('  Product 1:');
  console.log('    Name: "Kabel Data Fast Charger 1 Meter Micro Usb / Type C - Original"');
  console.log('    Shop: "TECHNOLOGY17"');
  console.log('    Rating: 4.582109352790676');

  console.log('\nACTUAL (from conversion):');
  console.log('  Product 1:');
  console.log('    Name:', converted[0]?.title);
  console.log('    Shop:', converted[0]?.shopName);
  console.log('    Rating:', converted[0]?.rating);

  // Check if match
  const p1 = converted[0];
  if (p1) {
    const nameMatch = p1.title.includes('Kabel Data') && p1.title.includes('Fast Charger');
    const shopMatch = p1.shopName === 'TECHNOLOGY17';
    const ratingMatch = p1.rating > 4.5;

    console.log('\n✅ VALIDATION:');
    console.log('  Name match:', nameMatch ? '✅' : '❌');
    console.log('  Shop match:', shopMatch ? '✅' : '❌');
    console.log('  Rating match:', ratingMatch ? '✅' : '❌');

    if (nameMatch && shopMatch && ratingMatch) {
      console.log('\n🎉 SUCCESS! Data conversion is working correctly!');
    } else {
      console.error('\n❌ FAILURE! Data conversion has issues!');
      console.error('💡 Possible causes:');
      if (!nameMatch) console.error('   - Name field is wrong or truncated');
      if (!shopMatch) console.error('   - Shop name field is wrong or missing');
      if (!ratingMatch) console.error('   - Rating field is wrong or missing');
    }
  }

} else {
  console.error('❌ No API products captured!');
  console.log('\n💡 TROUBLESHOOTING:');
  console.log('1. Scroll ke bawah halaman untuk trigger API call');
  console.log('2. Refresh halaman (F5)');
  console.log('3. Cek Network tab (F12 → Network) untuk request ke /api/v4/search');
  console.log('4. Pastikan tidak diblokir oleh ad blocker');
}

// 4. Cek DOM products (fallback)
console.log('\n\n🔍 STEP 4: Checking DOM Products (Fallback)...');
const domSelectors = ['[data-sqe="item"]', '.shopee-search-item-result__item'];
let domProducts = [];

for (const sel of domSelectors) {
  const els = document.querySelectorAll(sel);
  if (els.length > 0) {
    console.log(`Found ${els.length} DOM products with selector: "${sel}"`);
    domProducts = Array.from(els);
    break;
  }
}

if (domProducts.length > 0) {
  console.log('\n📋 Sample DOM Product (First 1):');
  const firstProduct = domProducts[0];
  const text = firstProduct.textContent || '';

  // Cari title di DOM
  const titleEl = firstProduct.querySelector('a[href*="/product-"]');
  const title = titleEl?.textContent?.trim() || 'NOT FOUND';

  // Cari shop name
  const shopEl = firstProduct.querySelector('[class*="shop"], [class*="merchant"]');
  const shop = shopEl?.textContent?.trim() || 'NOT FOUND';

  console.log('  DOM Title:', title.substring(0, 50));
  console.log('  DOM Shop:', shop);

  console.log('\n⚠️ DOM parsing is LESS ACCURATE than API!');
  console.log('💡 If extension is using DOM data, that explains the wrong titles/shops');
}

console.log('\n' + '='.repeat(70));
console.log('📝 NEXT STEPS:');
console.log('='.repeat(70));
console.log('1. Jika "No API products captured": Network interception tidak bekerja');
console.log('2. Jika conversion salah: Mapping field tidak sesuai struktur API');
console.log('3. Jika semua OK di sini tapi widget salah: Issue di render logic');
console.log('4. Screenshot output ini dan attach ke bug report');
console.log('='.repeat(70));
