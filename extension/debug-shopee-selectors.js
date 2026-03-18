/**
 * Shopee DOM Structure Debugger
 * Run this script in the browser console on Shopee search page
 * to find the correct selectors for scraping
 */

(function() {
  console.log('🔍 Shopee DOM Debugger Started');
  console.log('='.repeat(60));

  // 1. Cari semua elemen yang mengandung harga
  console.log('\n📊 Step 1: Mencari elemen dengan harga...');
  const priceElements = document.querySelectorAll('*');
  const productCandidates = [];

  priceElements.forEach((el, index) => {
    const text = el.textContent || '';
    const priceMatch = text.match(/Rp\s*[\d.,]+/);

    if (priceMatch && priceMatch.index < 50) { // Harga di awal text
      const parent = el.parentElement;
      const hasImage = parent?.querySelector('img');
      const hasLink = parent?.querySelector('a');

      if (hasImage && hasLink) {
        productCandidates.push({
          index,
          element: el,
          parent,
          className: parent?.className,
          priceText: priceMatch[0],
          title: parent?.querySelector('a, h1, h2, h3, h4, h5, h6')?.textContent?.trim().substring(0, 50)
        });
      }
    }
  });

  console.log(`✅ Ditemukan ${productCandidates.length} kandidat produk`);

  // Tampilkan 5 kandidat pertama
  productCandidates.slice(0, 5).forEach((candidate, i) => {
    console.log(`\n${i + 1}. Class: ${candidate.className}`);
    console.log(`   Price: ${candidate.priceText}`);
    console.log(`   Title: ${candidate.title}`);
  });

  // 2. Cari container utama
  console.log('\n\n📦 Step 2: Mencari container produk...');
  const containerSelectors = [
    '.shopee-search-item-result__item',
    '[data-sqe="item"]',
    '.col-xs-2-4',
    '.shopee-item-card',
    '[class*="item-card"]',
    '[class*="search-item"]',
    '.row .col-xs-2-4'
  ];

  containerSelectors.forEach(selector => {
    const elements = document.querySelectorAll(selector);
    if (elements.length > 0) {
      console.log(`✅ Selector "${selector}" ditemukan: ${elements.length} elemen`);
      console.log(`   Sample element:`, elements[0]);
    } else {
      console.log(`❌ Selector "${selector}" tidak ditemukan`);
    }
  });

  // 3. Analisis struktur produk
  console.log('\n\n🔬 Step 3: Analisis struktur produk lengkap...');
  if (productCandidates.length > 0) {
    const sampleProduct = productCandidates[0].parent;
    console.log('Sample product structure:', sampleProduct);

    // Cari semua child elements
    console.log('\nChild elements:');
    Array.from(sampleProduct.children).forEach((child, i) => {
      console.log(`  ${i}. ${child.tagName}.${child.className}`);
    });

    // Cari elemen penting
    const importantElements = {
      title: sampleProduct.querySelector('[class*="title"], a, h1, h2, h3'),
      price: sampleProduct.querySelector('[class*="price"], [class*="Price"]'),
      sold: sampleProduct.querySelector('[class*="sold"], [class*="Sold"], [class*="terjual"]'),
      rating: sampleProduct.querySelector('[class*="rating"], [class*="star"], [class*="Rating"]'),
      shop: sampleProduct.querySelector('[class*="shop"], [class*="account"], [class*="store"]'),
      image: sampleProduct.querySelector('img'),
      link: sampleProduct.querySelector('a')
    };

    console.log('\nImportant elements:');
    Object.entries(importantElements).forEach(([key, el]) => {
      if (el) {
        console.log(`  ✅ ${key}:`, {
          tagName: el.tagName,
          className: el.className,
          text: el.textContent?.trim().substring(0, 30)
        });
      } else {
        console.log(`  ❌ ${key}: Not found`);
      }
    });
  }

  // 4. Generate selector suggestion
  console.log('\n\n💡 Step 4: Rekomendasi selector...');
  if (productCandidates.length > 0) {
    const uniqueClasses = new Set();
    productCandidates.forEach(c => {
      if (c.parent?.className) {
        uniqueClasses.add(c.parent.className);
      }
    });

    console.log('Unique parent class names:');
    Array.from(uniqueClasses).slice(0, 10).forEach(cls => {
      console.log(`  - .${cls.toString().split(' ').join('.')}`);
    });
  }

  // 5. Test scraping dengan data aktual
  console.log('\n\n🧪 Step 5: Test scraping dengan data aktual...');
  const testScrape = () => {
    // Gunakan selector yang paling mungkin work
    const products = [];

    // Coba dengan class yang mengandung 'item' atau 'card'
    const allItems = document.querySelectorAll('*[class]');
    const seen = new Set();

    allItems.forEach((el) => {
      const className = el.className?.toString() || '';
      const hasImage = el.querySelector('img');
      const hasPrice = el.textContent?.match(/Rp\s*([\d.,]+)/);

      if (hasImage && hasPrice && !seen.has(el)) {
        seen.add(el);

        const titleEl = el.querySelector('a, h1, h2, h3, [class*="title"]');
        const title = titleEl?.textContent?.trim() || '';
        const price = parseFloat(hasPrice[1].replace(/\./g, '').replace(',', '.')) || 0;

        if (title.length > 10 && price > 0) {
          products.push({
            className: className.split(' ')[0],
            title: title.substring(0, 50),
            price,
            html: el.outerHTML.substring(0, 200)
          });
        }
      }
    });

    console.log(`✅ Berhasil scrape ${products.length} produk`);
    products.slice(0, 3).forEach((p, i) => {
      console.log(`\n${i + 1}. ${p.title}`);
      console.log(`   Class: ${p.className}`);
      console.log(`   Price: Rp ${p.price.toLocaleString('id-ID')}`);
    });

    return products;
  };

  const scrapedProducts = testScrape();

  console.log('\n' + '='.repeat(60));
  console.log('✨ Debug selesai!');
  console.log('💡 Copy data di atas untuk update selector di extension');
  console.log('='.repeat(60));

  // Return results for further analysis
  window.__SHOPEE_DEBUG__ = {
    productCandidates,
    scrapedProducts,
    timestamp: new Date().toISOString()
  };
})();
