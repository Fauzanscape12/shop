/**
 * Test Script: Shopee Product Detail API
 * Jalankan di Console browser (F12) saat di halaman Shopee
 *
 * Script ini akan:
 * 1. Mengambil itemid dan shopid dari produk di halaman
 * 2. Test API detail produk
 * 3. Menampilkan hasilnya
 */

(async function testProductDetailAPI() {
  console.log('═══════════════════════════════════════════════════════');
  console.log('🧪 Shopee Product Detail API Test');
  console.log('═══════════════════════════════════════════════════════\n');

  // Ambil link produk dari halaman
  const productLinks = Array.from(document.querySelectorAll('a[href*="/product-"]'))
    .slice(0, 5) // Ambil 5 produk pertama
    .map(a => a.getAttribute('href'))
    .filter(Boolean);

  if (productLinks.length === 0) {
    console.error('❌ Tidak ada link produk ditemukan!');
    console.log('💡 Pastikan Anda di halaman search Shopee');
    return;
  }

  console.log(`✅ Found ${productLinks.length} products\n`);

  // Ekstrak itemid dan shopid
  const products = productLinks.map(link => {
    const match = link.match(/product-(\d+)-(\d+)/);
    if (match) {
      return {
        shopid: match[1],
        itemid: match[2],
        link
      };
    }
    return null;
  }).filter(Boolean);

  console.log('📦 Products to test:');
  products.forEach((p, i) => {
    console.log(`  ${i + 1}. ItemID: ${p.itemid} | ShopID: ${p.shopid}`);
  });
  console.log('');

  // Test API untuk setiap produk
  const results = [];

  for (let i = 0; i < Math.min(products.length, 3); i++) { // Max 3 produk
    const { shopid, itemid } = products[i];
    const apiUrl = `https://shopee.co.id/api/v4/product/get_product_detail?itemid=${itemid}&shopid=${shopid}`;

    console.log(`\n🌐 Testing API ${i + 1}/${Math.min(products.length, 3)}...`);
    console.log(`   URL: ${apiUrl}`);

    try {
      const response = await fetch(apiUrl);
      console.log(`   Status: ${response.status} ${response.statusText}`);

      if (!response.ok) {
        console.error(`   ❌ Failed: ${response.status}`);
        results.push({
          product: products[i],
          success: false,
          error: `HTTP ${response.status}`
        });
        continue;
      }

      const data = await response.json();

      if (data && data.data && data.data.item) {
        const item = data.data.item;

        // Extract data penting
        const reviewCount = item.cmt_count || 0;
        const createdTime = item.created_time ? new Date(item.created_time * 1000) : null;
        const rating = item.item_rating?.rating_star || 0;
        const sold = item.historical_sold || 0;

        console.log(`   ✅ Success!`);
        console.log(`   📊 Review Count: ${reviewCount}`);
        console.log(`   📅 Upload Date: ${createdTime ? createdTime.toLocaleDateString('id-ID', {
          day: '2-digit',
          month: 'short',
          year: 'numeric'
        }) : 'Unknown'}`);
        console.log(`   ⭐ Rating: ${rating}`);
        console.log(`   🛒 Sold: ${sold}`);

        results.push({
          product: products[i],
          success: true,
          data: {
            reviewCount,
            uploadDate: createdTime,
            rating,
            sold
          }
        });
      } else {
        console.error(`   ❌ Invalid response structure`);
        console.log(`   Response keys:`, Object.keys(data));
        results.push({
          product: products[i],
          success: false,
          error: 'Invalid structure'
        });
      }

    } catch (error) {
      console.error(`   ❌ Error:`, error.message);
      results.push({
        product: products[i],
        success: false,
        error: error.message
      });
    }

    // Delay antar request (biar tidak kena rate limit)
    if (i < Math.min(products.length, 3) - 1) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }

  // Summary
  console.log('\n═══════════════════════════════════════════════════════');
  console.log('📊 TEST SUMMARY');
  console.log('═══════════════════════════════════════════════════════\n');

  const success = results.filter(r => r.success).length;
  const failed = results.filter(r => !r.success).length;

  console.log(`Total Tested: ${results.length}`);
  console.log(`✅ Success: ${success}`);
  console.log(`❌ Failed: ${failed}\n`);

  if (success > 0) {
    console.log('📋 Successful Results:');
    results.filter(r => r.success).forEach((r, i) => {
      console.log(`\n  ${i + 1}. Product ${r.product.itemid}:`);
      console.log(`     Reviews: ${r.data.reviewCount}`);
      console.log(`     Upload: ${r.data.uploadDate ? r.data.uploadDate.toLocaleDateString('id-ID') : 'Unknown'}`);
      console.log(`     Rating: ${r.data.rating}`);
    });
  }

  if (failed > 0) {
    console.log('\n❌ Failed Results:');
    results.filter(r => !r.success).forEach((r, i) => {
      console.log(`\n  ${i + 1}. Product ${r.product.itemid}:`);
      console.log(`     Error: ${r.error}`);
    });
  }

  console.log('\n═══════════════════════════════════════════════════════');

  // Return untuk programmatic use
  return results;
})();
