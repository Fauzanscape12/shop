/**
 * SHOPEE DOM INSPECTOR
 * Paste di console Shopee (F12) untuk auto-detect struktur DOM terbaru
 *
 * Cara pakai:
 * 1. Buka https://shopee.co.id/search?keyword=kondom
 * 2. Buka Console (F12)
 * 3. Paste seluruh isi file ini
 * 4. Tekan Enter
 * 5. Lihat hasil analisa
 */

(function() {
  console.log('🔍 Shopee DOM Inspector Started...');
  console.log('========================================\n');

  // ============================================
  // STEP 1: Cari container produk
  // ============================================
  console.log('📦 STEP 1: Mencari container produk...');

  const productContainers = [
    // Shopee 2025 classes
    '.shopee-search-item-result__item',
    '[data-sqe="item"]',
    '.col-xs-2-4.shopee-search-item-result__item',
    '.shopee-search-item-result__item .col-xs-2-4',
    // Generic patterns
    '[class*="search-item"]',
    '[class*="product-item"]',
    '[class*="item-card"]',
  ];

  let foundContainer = null;
  let containerSelector = '';

  for (const selector of productContainers) {
    const elements = document.querySelectorAll(selector);
    if (elements.length > 0) {
      foundContainer = elements;
      containerSelector = selector;
      console.log(`✅ Found: ${selector} (${elements.length} items)`);
      break;
    }
  }

  if (!foundContainer) {
    console.error('❌ Container tidak ditemukan!');
    console.log('Mencoba fallback strategy...');

    // Fallback: Cari element dengan pattern tertentu
    const allElements = document.querySelectorAll('*');
    const candidates = [];

    allElements.forEach(el => {
      const text = el.textContent?.trim() || '';
      const hasPrice = /Rp\s*[\d.,]+/.test(text);
      const hasLink = el.querySelector('a');
      const hasImage = el.querySelector('img');

      if (hasPrice && hasLink && hasImage) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 100 && rect.height > 100) {
          candidates.push(el);
        }
      }
    });

    if (candidates.length > 0) {
      console.log(`✅ Found ${candidates.length} candidates via heuristics`);
      foundContainer = candidates.slice(0, 10); // Sample 10
      containerSelector = 'HEURISTIC';
    }
  }

  if (!foundContainer || foundContainer.length === 0) {
    console.error('❌ Gagal total! Tidak ada produk yang ditemukan.');
    console.log('Silakan screenshot halaman dan kirim ke developer.');
    return;
  }

  // ============================================
  // STEP 2: Analisa struktur produk pertama
  // ============================================
  console.log('\n📋 STEP 2: Menganalisa struktur produk pertama...\n');

  const firstProduct = foundContainer[0];
  const productHTML = firstProduct.outerHTML;

  console.log('Container HTML (first 500 chars):');
  console.log(productHTML.substring(0, 500));
  console.log('...\n');

  // ============================================
  // STEP 3: Cari Judul Produk
  // ============================================
  console.log('📝 STEP 3: Mencari JUDUL produk...\n');

  const titleCandidates = [
    // Link elements
    firstProduct.querySelector('a[href*="/product-"]'),
    firstProduct.querySelector('a'),
    // Heading elements
    firstProduct.querySelector('h1'),
    firstProduct.querySelector('h2'),
    firstProduct.querySelector('h3'),
    firstProduct.querySelector('h4'),
    // Elements with title-related classes
    firstProduct.querySelector('[class*="title"]'),
    firstProduct.querySelector('[class*="name"]'),
    // All links in product
    ...Array.from(firstProduct.querySelectorAll('a')),
  ];

  console.log('Title candidates:');
  titleCandidates.forEach((el, index) => {
    if (el) {
      const text = el.textContent?.trim() || el.getAttribute('title') || '';
      const className = el.className || '';
      const tag = el.tagName;

      if (text.length > 10 && text.length < 300) {
        console.log(`${index + 1}. [${tag}] ${className}`);
        console.log(`   Text: ${text.substring(0, 60)}...`);
      }
    }
  });

  // ============================================
  // STEP 4: Cari Harga
  // ============================================
  console.log('\n💰 STEP 4: Mencari HARGA produk...\n');

  const priceElements = firstProduct.querySelectorAll('*');
  console.log('Price candidates (elements with numbers):');

  let foundPrices = [];
  priceElements.forEach((el) => {
    const text = el.textContent?.trim() || '';
    // Cari pattern harga: Rp xxx atau xxx.xxx
    const priceMatch = text.match(/(?:Rp\s*)?(\d{1,3}(?:\.\d{3})+)/);

    if (priceMatch) {
      const price = parseInt(priceMatch[1].replace(/\./g, ''));
      if (price >= 1000 && price <= 100000000) {
        const className = el.className || '';
        const tag = el.tagName;

        if (!foundPrices.find(p => p.price === price)) {
          foundPrices.push({ price, className, tag, text: text.substring(0, 30) });
        }
      }
    }
  });

  foundPrices.forEach((item, index) => {
    console.log(`${index + 1}. [${item.tag}] ${item.className}`);
    console.log(`   Price: ${item.price}`);
    console.log(`   Text: ${item.text}`);
  });

  // ============================================
  // STEP 5: Cari Shop Name
  // ============================================
  console.log('\n🏪 STEP 5: Mencari NAMA TOKO...\n');

  const shopCandidates = [
    firstProduct.querySelector('[class*="shop"]'),
    firstProduct.querySelector('[class*="store"]'),
    firstProduct.querySelector('[class*="seller"]'),
    firstProduct.querySelector('[class*="merchant"]'),
  ];

  console.log('Shop candidates:');
  shopCandidates.forEach((el, index) => {
    if (el) {
      const text = el.textContent?.trim() || '';
      const className = el.className || '';
      const tag = el.tagName;

      if (text.length > 2 && text.length < 100) {
        console.log(`${index + 1}. [${tag}] ${className}`);
        console.log(`   Text: ${text}`);
      }
    }
  });

  // Cari semua text yang mungkin shop name
  console.log('\nAll text elements (possible shop names):');
  const allTextElements = firstProduct.querySelectorAll('*');
  let possibleShops = [];

  allTextElements.forEach((el) => {
    const text = el.textContent?.trim() || '';
    const className = el.className || '';

    // Filter: tidak mengandung angka, Rp, dll
    if (
      text.length > 2 &&
      text.length < 100 &&
      !text.includes('Rp') &&
      !text.includes('Terjual') &&
      !/\d/.test(text) &&
      !text.includes('star') &&
      el.children.length === 0 // Leaf node
    ) {
      possibleShops.push({ text, className });
    }
  });

  // Filter unik
  possibleShops = possibleShops.filter((item, index, self) =>
    index === self.findIndex((t) => t.text === item.text)
  );

  possibleShops.slice(0, 10).forEach((item, index) => {
    console.log(`${index + 1}. ${item.text}`);
    console.log(`   Class: ${item.className}`);
  });

  // ============================================
  // STEP 6: Cari Rating
  // ============================================
  console.log('\n⭐ STEP 6: Mencari RATING produk...\n');

  const ratingCandidates = [
    firstProduct.querySelector('[class*="rating"]'),
    firstProduct.querySelector('[class*="star"]'),
    firstProduct.querySelector('[class*="score"]'),
  ];

  console.log('Rating candidates:');
  ratingCandidates.forEach((el, index) => {
    if (el) {
      const text = el.textContent?.trim() || '';
      const className = el.className || '';
      const tag = el.tagName;

      console.log(`${index + 1}. [${tag}] ${className}`);
      console.log(`   Text: ${text}`);

      // Cari pattern rating: x.x
      const ratingMatch = text.match(/(\d\.\d)/);
      if (ratingMatch) {
        console.log(`   ⭐ RATING FOUND: ${ratingMatch[1]}`);
      }
    }
  });

  // Cari di semua text
  console.log('\nSearching for rating patterns in all text...');
  allTextElements.forEach((el) => {
    const text = el.textContent?.trim() || '';
    const ratingMatch = text.match(/(\d\.\d{1,2})/);

    if (ratingMatch) {
      const rating = parseFloat(ratingMatch[1]);
      if (rating >= 1.0 && rating <= 5.0) {
        const className = el.className || '';
        console.log(`Found: ${rating} in [${className}]`);
        console.log(`  Text: ${text.substring(0, 50)}`);
      }
    }
  });

  // ============================================
  // STEP 7: Cari Sold Count
  // ============================================
  console.log('\n🛒 STEP 7: Mencaci TERJUAL...\n');

  const soldPatterns = [
    /(\d+)\s*Terjual/,
    /Terjual\s*(\d+)/,
    /(\d+)\s*RB/,
    /(\d+)\s*ribu/,
    /(\d+)\+/,
    /(\d+)(?=\s*Terjual)/,
  ];

  console.log('Searching for sold patterns...');
  allTextElements.forEach((el) => {
    const text = el.textContent?.trim() || '';

    soldPatterns.forEach((pattern) => {
      const match = text.match(pattern);
      if (match) {
        const className = el.className || '';
        console.log(`Found: ${match[0]} in [${className}]`);
        console.log(`  Full text: ${text.substring(0, 50)}`);
      }
    });
  });

  // ============================================
  // STEP 8: Generate Recommended Selectors
  // ============================================
  console.log('\n📋 STEP 8: RECOMMENDED SELECTORS\n');
  console.log('========================================');
  console.log('Berdasarkan analisa, berikut selector yang disarankan:\n');

  console.log('🎯 PRODUCT CONTAINER:');
  console.log(`   Selector: ${containerSelector}`);
  console.log(`   Count: ${foundContainer.length}\n`);

  // Judul: cari link produk
  const productLink = firstProduct.querySelector('a[href*="/product-"]');
  if (productLink) {
    console.log('📝 TITLE (JUDUL):');
    console.log(`   Selector: a[href*="/product-"]`);
    console.log(`   Get: .textContent or .title\n`);
  }

  // Harga: cari element dengan class yang sama
  if (foundPrices.length > 0) {
    console.log('💰 PRICE (HARGA):');
    console.log(`   Selector: ${foundPrices[0].className || 'span'}`);
    console.log(`   Pattern: /Rp?\\s*(\\d[\\.\\d]+)/\n`);
  }

  // Shop: manual inspection
  console.log('🏪 SHOP NAME:');
  console.log('   ⚠️ PERLU MANUAL INSPECTION');
  console.log('   Cek elemen dengan teks nama toko di atas\n');

  console.log('========================================');
  console.log('\n✅ Inspection selesai!');
  console.log('📸 Silakan screenshot halaman dan console ini, lalu kirim ke developer.');

  // Return hasil untuk debugging
  return {
    containerSelector,
    containerCount: foundContainer.length,
    firstProductHTML: productHTML.substring(0, 1000),
    recommendations: {
      container: containerSelector,
    }
  };
})();
