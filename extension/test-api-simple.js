/**
 * Simple Product Detail API Test
 * Cara pakai:
 * 1. Buka halaman search Shopee (contoh: https://shopee.co.id/search?keyword=iphone)
 * 2. Tunggu produk muncul
 * 3. Copy-paste script ini ke Console (F12)
 * 4. Tekan Enter
 */

(async function testAPI() {
  console.clear();
  console.log('🧪 Testing Shopee Product Detail API...\n');

  // Ambil semua link produk
  const links = Array.from(document.querySelectorAll('a'))
    .map(a => a.href)
    .filter(href => href && href.includes('/product-'))
    .slice(0, 3); // Ambil 3 produk pertama

  if (links.length === 0) {
    console.error('❌ Tidak ada link produk ditemukan!');
    console.log('💡 Pastikan Anda di halaman search Shopee dan produk sudah muncul');
    console.log('💡 Contoh: https://shopee.co.id/search?keyword=iphone');
    return;
  }

  console.log(`✅ Found ${links.length} products\n`);

  // Extract itemid dan shopid
  const products = links.map(link => {
    const match = link.match(/product-(\d+)-(\d+)/);
    return match ? { itemid: match[2], shopid: match[1], link } : null;
  }).filter(Boolean);

  console.log('Products to test:');
  products.forEach((p, i) => {
    console.log(`  ${i + 1}. https://shopee.co.id${p.link}`);
  });
  console.log('');

  // Test API
  for (let i = 0; i < products.length; i++) {
    const { itemid, shopid } = products[i];
    const url = `https://shopee.co.id/api/v4/product/get_product_detail?itemid=${itemid}&shopid=${shopid}`;

    console.log(`\n🌐 Test ${i + 1}/${products.length}...`);
    console.log(`   ItemID: ${itemid}`);
    console.log(`   ShopID: ${shopid}`);

    try {
      const res = await fetch(url);

      if (!res.ok) {
        console.error(`   ❌ HTTP ${res.status}`);
        continue;
      }

      const data = await res.json();

      if (data?.data?.item) {
        const item = data.data.item;

        const reviews = item.cmt_count || 0;
        const created = item.created_time ? new Date(item.created_time * 1000).toLocaleDateString('id-ID') : 'Unknown';
        const rating = item.item_rating?.rating_star || 0;
        const sold = item.historical_sold || 0;

        console.log(`   ✅ SUCCESS!`);
        console.log(`   📊 Reviews: ${reviews}`);
        console.log(`   📅 Upload: ${created}`);
        console.log(`   ⭐ Rating: ${rating}`);
        console.log(`   🛒 Sold: ${sold}`);

      } else {
        console.error(`   ❌ Invalid response`);
      }

    } catch (err) {
      console.error(`   ❌ Error: ${err.message}`);
    }

    // Delay
    if (i < products.length - 1) {
      await new Promise(r => setTimeout(r, 1000));
    }
  }

  console.log('\n✅ Test complete!');
})();
