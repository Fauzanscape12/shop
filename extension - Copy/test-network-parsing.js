/**
 * TEST SCRIPT untuk Parsing network.txt
 * Gunakan script ini untuk test apakah parsing data berjalan benar
 *
 * Cara pakai:
 * 1. Buat file HTML baru di komputer Anda
 * 2. Copy-paste script ini
 * 3. Letakkan file network.txt di folder yang sama
 * 4. Buka HTML di browser
 * 5. Lihat hasil di console
 */

<!DOCTYPE html>
<html>
<head>
  <title>Test ShopeeMax Parsing</title>
</head>
<body>
  <h1>Test ShopeeMax Data Parsing</h1>
  <p>Buka Console (F12) untuk melihat hasil</p>

  <script>
    async function testNetworkParsing() {
      console.log('='.repeat(60));
      console.log('🔍 TEST PARSING network.txt');
      console.log('='.repeat(60));

      try {
        // Load network.txt
        const response = await fetch('network.txt');
        const text = await response.text();
        const data = JSON.parse(text);

        console.log('✅ network.txt loaded successfully!');
        console.log('📊 Structure:', {
          hasItems: !!data.items,
          itemCount: data.items?.length || 0,
          total_count: data.total_count
        });

        if (!data.items || data.items.length === 0) {
          console.error('❌ No items found in network.txt!');
          return;
        }

        // Test parsing 5 produk pertama
        console.log('\n📋 TESTING FIRST 5 PRODUCTS:');
        console.log('='.repeat(60));

        data.items.slice(0, 5).forEach((item, index) => {
          const product = item.item_basic || item;

          console.log(`\nProduct ${index + 1}:`);
          console.log('  Raw data keys:', Object.keys(product));

          // Extract fields seperti extension
          const extracted = {
            itemid: product.itemid,
            shopid: product.shopid,
            name: product.name?.substring(0, 50) + '...',
            nameLength: product.name?.length || 0,
            shop_name: product.shop_name || 'MISSING',
            rating: product.item_rating?.rating_star || 0,
            sold: product.historical_sold || product.sold || 0,
            price: product.price / 100000
          };

          console.log('  Extracted data:', extracted);

          // Validation
          const issues = [];
          if (!extracted.name || extracted.nameLength < 10) {
            issues.push('SHORT/MISSING NAME');
          }
          if (extracted.shop_name === 'MISSING') {
            issues.push('MISSING SHOP NAME');
          }
          if (extracted.rating === 0) {
            issues.push('ZERO RATING');
          }

          if (issues.length > 0) {
            console.warn('  ⚠️ ISSUES:', issues.join(', '));
          } else {
            console.log('  ✅ All fields OK');
          }
        });

        // Test conversion function
        console.log('\n🔄 TESTING CONVERSION FUNCTION:');
        console.log('='.repeat(60));

        function convertAPIProductToProductData(apiProduct, index) {
          const product = apiProduct.item_basic || apiProduct;

          // Extract title
          let title = '';
          if (product.name && typeof product.name === 'string' && product.name.trim().length > 0) {
            title = product.name.trim();
          }

          // Extract shop name
          let shopName = 'Unknown Shop';
          if (product.shop_name && typeof product.shop_name === 'string' && product.shop_name.trim().length > 2) {
            shopName = product.shop_name.trim().substring(0, 50);
          }

          // Extract rating
          let rating = 0;
          if (product.item_rating?.rating_star && typeof product.item_rating.rating_star === 'number') {
            rating = product.item_rating.rating_star;
          }

          return {
            id: `api-${product.itemid}-${product.shopid}`,
            title: title.substring(0, 100),
            titleLength: title.length,
            shopName: shopName,
            rating: rating,
            sold: product.historical_sold || product.sold || 0,
            price: product.price / 100000
          };
        }

        // Test 3 produk
        data.items.slice(0, 3).forEach((item, index) => {
          const result = convertAPIProductToProductData(item, index);
          console.log(`\nConverted Product ${index + 1}:`, result);

          // Check if matches expected
          if (index === 0) {
            // First product from network.txt
            console.log('\n  EXPECTED (from network.txt):');
            console.log('    Name: "Kabel Data Fast Charger 1 Meter Micro Usb / Type C - Original"');
            console.log('    Shop: "TECHNOLOGY17"');
            console.log('    Rating: 4.582109352790676');

            console.log('\n  ACTUAL (from conversion):');
            console.log(`    Name: "${result.title}"`);
            console.log(`    Shop: "${result.shopName}"`);
            console.log(`    Rating: ${result.rating}`);

            if (result.title.includes('Kabel Data') && result.shopName === 'TECHNOLOGY17' && result.rating > 4) {
              console.log('\n  ✅✅✅ CONVERSION CORRECT! ✅✅✅');
            } else {
              console.error('\n  ❌❌❌ CONVERSION WRONG! ❌❌❌');
            }
          }
        });

      } catch (error) {
        console.error('❌ ERROR:', error);
      }
    }

    // Run test
    testNetworkParsing();
  </script>
</body>
</html>
