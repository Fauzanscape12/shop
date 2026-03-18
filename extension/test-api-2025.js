/**
 * Shopee Product Detail API Test (Updated 2025)
 * Support format link baru: /...-i.{shopid}.{itemid}
 */

(async function testProductDetailAPI() {
  console.clear();
  console.log('═══════════════════════════════════════════════════════');
  console.log('🧪 Testing Shopee Product Detail API (2025 Format)');
  console.log('═══════════════════════════════════════════════════════\n');

  // Ambil semua link produk dengan format 2025
  const allLinks = Array.from(document.querySelectorAll('a[href*="/"]'))
    .map(a => a.href)
    .filter(href => {
      // Format 2025: mengandung -i.{angka}.{angka}
      return href && href.match(/-i\.\d+\.\d+/);
    })
    .slice(0, 3); // Ambil 3 produk pertama

  if (allLinks.length === 0) {
    console.error('❌ Tidak ada link produk ditemukan!');
    console.log('💡 Pastikan Anda di halaman search Shopee');
    console.log('💡 Scroll ke bawah untuk load produk');
    return;
  }

  console.log(`✅ Found ${allLinks.length} products\n`);

  // Extract shopid dan itemid dari format baru
  const products = allLinks.map(link => {
    // Format: /...-i.{shopid}.{itemid}
    const match = link.match(/-i\.(\d+)\.(\d+)/);
    return match ? {
      shopid: match[1],
      itemid: match[2],
      link
    } : null;
  }).filter(Boolean);

  console.log('📦 Products to test:');
  products.forEach((p, i) => {
    console.log(`  ${i + 1}. ItemID: ${p.itemid} | ShopID: ${p.shopid}`);
    console.log(`     Link: https://shopee.co.id${p.link}`);
  });
  console.log('');

  // Test API untuk setiap produk
  for (let i = 0; i < products.length; i++) {
    const { shopid, itemid } = products[i];
    const apiUrl = `https://shopee.co.id/api/v4/product/get_product_detail?itemid=${itemid}&shopid=${shopid}`;

    console.log(`\n🌐 Test ${i + 1}/${products.length}...`);
    console.log(`   API: ${apiUrl}`);

    try {
      const res = await fetch(apiUrl);

      console.log(`   Status: ${res.status} ${res.statusText}`);

      if (!res.ok) {
        console.error(`   ❌ HTTP Error: ${res.status}`);
        console.log(`   💡 Mungkin perlu login ke Shopee dulu`);
        continue;
      }

      const data = await res.json();

      if (data?.data?.item) {
        const item = data.data.item;

        const reviews = item.cmt_count || 0;
        const created = item.created_time
          ? new Date(item.created_time * 1000).toLocaleDateString('id-ID', {
              day: '2-digit',
              month: 'short',
              year: 'numeric'
            })
          : 'Unknown';
        const rating = item.item_rating?.rating_star || 0;
        const sold = item.historical_sold || 0;

        console.log(`   ✅ SUCCESS!`);
        console.log(`   📊 Review Count: ${reviews}`);
        console.log(`   📅 Upload Date: ${created}`);
        console.log(`   ⭐ Rating: ${rating}`);
        console.log(`   🛒 Sold: ${sold}`);

      } else {
        console.error(`   ❌ Invalid Response`);
        console.log(`   Keys:`, Object.keys(data || {}));
      }

    } catch (err) {
      console.error(`   ❌ Error: ${err.message}`);
    }

    // Delay 1 detik antar request
    if (i < products.length - 1) {
      await new Promise(r => setTimeout(r, 1000));
    }
  }

  console.log('\n═══════════════════════════════════════════════════════');
  console.log('✅ Test Complete!');
  console.log('═══════════════════════════════════════════════════════\n');

  console.log('💡 Next Steps:');
  console.log('  1. Reload extension di chrome://extensions/');
  console.log('  2. Refresh halaman Shopee (F5)');
  console.log('  3. Tunggu 5-10 detik untuk widget muncul');
  console.log('  4. Widget akan otomatis fetch detail produk\n');

  return products;
})();
