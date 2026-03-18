/**
 * Test API dengan Cookie (Authentication)
 * Cek apakah API butuh cookie untuk akses
 */

(async function testAPIWithCookie() {
  console.log('═══════════════════════════════════════════════════════');
  console.log('🧪 Testing Shopee API with Cookie');
  console.log('═══════════════════════════════════════════════════════\n');

  // Ambil link produk
  const links = Array.from(document.querySelectorAll('a'))
    .map(a => a.href)
    .filter(href => href && href.match(/-i\.\d+\.\d+/))
    .slice(0, 1);

  if (links.length === 0) {
    console.error('❌ No product links found. Scroll down first!');
    return;
  }

  // Extract shopid dan itemid
  const match = links[0].match(/-i\.(\d+)\.(\d+)/);
  if (!match) {
    console.error('❌ Invalid link format');
    return;
  }

  const shopid = match[1];
  const itemid = match[2];

  console.log('📦 Product Info:');
  console.log('   ShopID:', shopid);
  console.log('   ItemID:', itemid);
  console.log('   Link:', links[0]);
  console.log('');

  // Test 1: Tanpa cookie
  console.log('🌐 Test 1: API Call WITHOUT Cookie');
  try {
    const url1 = `https://shopee.co.id/api/v4/product/get_product_detail?itemid=${itemid}&shopid=${shopid}`;
    console.log('   URL:', url1);

    const res1 = await fetch(url1);
    console.log('   Status:', res1.status, res1.statusText);

    if (res1.ok) {
      const data = await res1.json();
      console.log('   ✅ SUCCESS (No cookie needed!)');
      console.log('   Reviews:', data.data?.item?.cmt_count);
      console.log('   Upload:', data.data?.item?.created_time ?
        new Date(data.data.item.created_time * 1000).toLocaleDateString('id-ID') : 'Unknown');
    } else {
      console.log('   ❌ FAILED - Status:', res1.status);
      console.log('   💡 Mungkin perlu cookie atau login');
    }
  } catch (err) {
    console.error('   ❌ Error:', err.message);
  }

  console.log('');

  // Test 2: Dengan cookie
  console.log('🌐 Test 2: API Call WITH Cookie');
  try {
    const url2 = `https://shopee.co.id/api/v4/product/get_product_detail?itemid=${itemid}&shopid=${shopid}`;
    console.log('   URL:', url2);

    const res2 = await fetch(url2, {
      headers: {
        'Cookie': document.cookie
      }
    });
    console.log('   Status:', res2.status, res2.statusText);

    if (res2.ok) {
      const data = await res2.json();
      console.log('   ✅ SUCCESS (With cookie!)');
      console.log('   Reviews:', data.data?.item?.cmt_count);
      console.log('   Upload:', data.data?.item?.created_time ?
        new Date(data.data.item.created_time * 1000).toLocaleDateString('id-ID') : 'Unknown');
    } else {
      console.log('   ❌ FAILED - Status:', res2.status);
      const text = await res2.text();
      console.log('   Response:', text.substring(0, 200));
    }
  } catch (err) {
    console.error('   ❌ Error:', err.message);
  }

  console.log('');

  // Test 3: Cek request header Shopee asli
  console.log('🌐 Test 3: Check Shopee Native Request');
  console.log('   💡 Buka tab Network (F12 → Network)');
  console.log('   💡 Klik salah satu produk');
  console.log('   💡 Cari request ke "get_product_detail"');
  console.log('   💡 Lihat parameter dan header-nya');
  console.log('');

  // Test 4: Cek apakah perlu parameter tambahan
  console.log('🌐 Test 4: Try with Extra Parameters');
  try {
    const url4 = `https://shopee.co.id/api/v4/product/get_product_detail?itemid=${itemid}&shopid=${shopid}&price_unit=1`;
    console.log('   URL:', url4);

    const res4 = await fetch(url4, {
      headers: {
        'Cookie': document.cookie,
        'Referer': window.location.href,
        'User-Agent': navigator.userAgent
      }
    });
    console.log('   Status:', res4.status, res4.statusText);

    if (res4.ok) {
      const data = await res4.json();
      console.log('   ✅ SUCCESS!');
      console.log('   Reviews:', data.data?.item?.cmt_count);
      console.log('   Upload:', data.data?.item?.created_time ?
        new Date(data.data.item.created_time * 1000).toLocaleDateString('id-ID') : 'Unknown');
    } else {
      console.log('   ❌ FAILED - Status:', res4.status);
    }
  } catch (err) {
    console.error('   ❌ Error:', err.message);
  }

  console.log('\n═══════════════════════════════════════════════════════');
  console.log('💡 Conclusion:');
  console.log('═══════════════════════════════════════════════════════\n');

  console.log('If Test 1 or 2 SUCCESS:');
  console.log('  → API works without special handling');
  console.log('  → Extension should work after reload\n');

  console.log('If all tests FAIL:');
  console.log('  → API might be protected');
  console.log('  → Need to find correct endpoint/parameters');
  console.log('  → Use alternative: Click product → Capture API in Network tab\n');

  console.log('═══════════════════════════════════════════════════════\n');
})();
