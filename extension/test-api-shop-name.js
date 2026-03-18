/**
 * 🔧 API SHOP NAME TEST - Khusus untuk mengecek shop name dari API
 *
 * Masalah: Shop name tidak muncul di halaman category/search secara visual
 * Solusi: Ambil dari API response yang memuat shop_name
 *
 * INSTRUKSI:
 * 1. Buka halaman Shopee category/search
 * 2. Buka Console (F12)
 * 3. Paste script ini
 * 4. Scroll ke bawah untuk trigger API
 * 5. Lihat output
 */

console.log('='.repeat(70));
console.log('🏪 API SHOP NAME TEST');
console.log('='.repeat(70));

// Monitor API calls secara realtime
console.log('\n📡 Monitoring API calls untuk shop name...');
console.log('💡 SCROLL KE BAWAH halaman untuk trigger API!\n');

// Setup interception khusus untuk shop name
const originalFetch = window.fetch;
let apiCallCount = 0;
let shopNamesFound = [];

window.fetch = function(...args) {
  const [url, options] = args;

  return originalFetch.apply(this, args)
    .then(async (response) => {
      if (typeof url === 'string' && url.includes('shopee.co.id/api/v4/search')) {
        apiCallCount++;
        console.log(`\n🎯 API Call #${apiCallCount} detected!`);

        try {
          const clonedResponse = response.clone();
          const data = await clonedResponse.json();

          // Cek struktur response
          console.log('Response structure:', {
            hasData: !!data?.data,
            hasSections: !!data?.data?.sections,
            hasItems: !!data?.data?.items,
            totalItems: data?.data?.items?.length || data?.data?.sections?.length || 0
          });

          // Extract products
          if (data && data.data) {
            let items: any[] = [];

            // Sections format
            if (data.data.sections && Array.isArray(data.data.sections)) {
              console.log('📦 Format: Sections');
              data.data.sections.forEach((section: any, idx: number) => {
                if (section.data?.item && Array.isArray(section.data.item)) {
                  console.log(`   Section ${idx}: ${section.data.item.length} items`);
                  items = items.concat(section.data.item);
                }
              });
            }
            // Items format
            else if (data.data.items && Array.isArray(data.data.items)) {
              console.log('📦 Format: Items array');
              items = data.data.items;
            }

            // Analisa shop names
            if (items.length > 0) {
              console.log(`\n📋 Found ${items.length} items in API response`);
              console.log('='.repeat(70));

              // Sample 3 produk pertama
              items.slice(0, 3).forEach((item: any, idx: number) => {
                const product = item.item_basic || item;

                console.log(`\nProduct ${idx + 1}:`);
                console.log('  Item ID:', product.itemid);
                console.log('  Shop ID:', product.shopid);
                console.log('  Product Name:', product.name?.substring(0, 40) + '...');

                // CEK SHOP NAME
                const shopName = product.shop_name;
                const hasShopName = !!shopName;

                if (hasShopName) {
                  console.log('  ✅ SHOP NAME:', shopName);
                  shopNamesFound.push(shopName);

                  // Cek apakah perlu cleaning
                  const needsCleaning =
                    shopName.includes('Pilih Lokal') ||
                    shopName.includes('Dikirim') ||
                    shopName.includes('RB+') ||
                    shopName.includes('Terjual');

                  if (needsCleaning) {
                    console.warn('  ⚠️ Shop name perlu cleaning!');
                  } else {
                    console.log('  ✅ Shop name bersih');
                  }
                } else {
                  console.error('  ❌ SHOP NAME MISSING!');
                  console.error('  Keys available:', Object.keys(product).slice(0, 20));
                }

                // Cek field lain yang mungkin mengandung shop name
                if (!hasShopName) {
                  if (product.shop) {
                    console.log('  💡 Mungkin di product.shop:', product.shop);
                  }
                  if (product.merchant) {
                    console.log('  💡 Mungkin di product.merchant:', product.merchant);
                  }
                }
              });

              // Summary shop names
              console.log('\n📊 SHOP NAME SUMMARY:');
              console.log('='.repeat(70));
              console.log(`Total shop names found: ${shopNamesFound.length}`);
              console.log(`Unique shop names: ${[...new Set(shopNamesFound)].length}`);
              console.log('Shop names:', [...new Set(shopNamesFound)].slice(0, 10));

              // Simpan ke window untuk debugging
              (window as any).testShopNames = shopNamesFound;
              console.log('\n💾 Disimpan ke window.testShopNames untuk akses lanjutan');

            } else {
              console.warn('⚠️ No items found in API response');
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

console.log('✅ API monitoring active!');
console.log('📝 Scroll sekarang untuk trigger API calls...\n');

// Auto-check setelah 5 detik
setTimeout(() => {
  console.log('\n' + '='.repeat(70));
  console.log('⏰ AUTO-CHECK: Apakah API calls ter-trigger?');
  console.log('='.repeat(70));

  if (apiCallCount === 0) {
    console.warn('❌ Belum ada API calls ter-trigger!');
    console.warn('💡 TRIK: Scroll lebih pelan atau tunggu halaman fully loaded');
    console.warn('💡 Alternatif: Refresh halaman (F5) dan scroll lagi');
  } else {
    console.log(`✅ ${apiCallCount} API calls ter-trigger!`);

    if (shopNamesFound.length > 0) {
      console.log(`✅ ${shopNamesFound.length} shop names berhasil di-extract!`);
      console.log('Shop names:', shopNamesFound.slice(0, 10));
      console.log('\n✨ BERHASIL! Shop name ada di API response!');
    } else {
      console.error('❌ API calls ada, tapi shop names tidak di-extract!');
      console.error('💡 Mungkin struktur API berubah');
    }
  }

  console.log('\n' + '='.repeat(70));
  console.log('📋 CHECKLIST:');
  console.log('='.repeat(70));
  console.log('✅ Pastikan sudah scroll ke bawah');
  console.log('✅ Cek Network tab (F12 → Network) untuk request ke /api/v4/search');
  console.log('✅ Klik request tersebut → Preview → Data → Items → Item_basic → shop_name');
  console.log('✅ Bandingkan dengan output di atas');
  console.log('='.repeat(70));

}, 5000);
