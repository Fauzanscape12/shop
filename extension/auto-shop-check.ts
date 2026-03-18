/**
 * 🔧 AUTO SHOP NAME CHECKER - Built-in Extension Feature
 * Extension akan otomatis mengecek dan menampilkan shop name
 *
 * Feature ini akan otomatis aktif saat extension berjalan
 */

// Auto-check shop name saat API products tercapture
let shopNameCheckDone = false;

function autoCheckShopNames() {
  if (shopNameCheckDone) return;

  console.log('='.repeat(70));
  console.log('🏪 AUTO SHOP NAME CHECKER');
  console.log('='.repeat(70));

  // Check setelah 5 detik
  setTimeout(() => {
    if (typeof window !== 'undefined' && (window as any).capturedAPIProducts) {
      const products = (window as any).capturedAPIProducts;

      if (products && products.length > 0) {
        console.log(`\n✅ Found ${products.length} products from API`);
        console.log('📊 Checking shop names...\n');

        let shopNamesFound = 0;
        let shopNamesMissing = 0;
        const uniqueShops = new Set();

        // Check 10 produk pertama
        products.slice(0, 10).forEach((p: any, idx: number) => {
          const product = p.item_basic || p;
          const shopName = product.shop_name;
          const productName = product.name?.substring(0, 30) + '...';

          if (shopName) {
            shopNamesFound++;
            uniqueShops.add(shopName);
            console.log(`  ${idx + 1}. ✅ ${productName}`);
            console.log(`      Shop: "${shopName}"`);
          } else {
            shopNamesMissing++;
            console.warn(`  ${idx + 1}. ❌ ${productName}`);
            console.warn(`      Shop: MISSING`);
          }
        });

        console.log('\n' + '='.repeat(70));
        console.log('📊 SHOP NAME SUMMARY:');
        console.log('='.repeat(70));
        console.log(`✅ With shop name: ${shopNamesFound}/10`);
        console.log(`❌ Missing shop name: ${shopNamesMissing}/10`);
        console.log(`🏪 Unique shops: ${uniqueShops.size}`);
        console.log(`Shop names:`, Array.from(uniqueShops).slice(0, 10));

        if (shopNamesFound > 0) {
          console.log('\n✨ SUCCESS! Shop names ADA di API response!');
          console.log('💡 Extension seharusnya menampilkan shop name dengan benar');
        } else {
          console.error('\n❌ FAILURE! Tidak ada shop name di API response');
          console.error('💡 Ini masalah API structure, bukan extension logic');
        }

        // Simpan hasil
        (window as any).shopNameCheckResult = {
          total: products.length,
          withShopName: shopNamesFound,
          missingShopName: shopNamesMissing,
          uniqueShops: Array.from(uniqueShops)
        };

        shopNameCheckDone = true;
      } else {
        console.warn('⚠️ No API products found yet');
        console.warn('💡 Coba scroll ke bawah untuk trigger API');
      }
    }
  }, 5000);
}

// Run auto-check
if (typeof document !== 'undefined') {
  // Run saat DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoCheckShopNames);
  } else {
    autoCheckShopNames();
  }
}

export { autoCheckShopNames };
