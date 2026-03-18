/**
 * AGGRESSIVE DOM ANALYZER
 * Run this in browser console on Shopee search page
 * This will show us EXACTLY what's in the DOM
 */

(function() {
  console.log('🔍 AGGRESSIVE DOM ANALYZER STARTED');
  console.log('='.repeat(80));

  // 1. Cari semua elemen yang ada harga
  console.log('\n\n📊 STEP 1: Mencari semua elemen dengan harga...');
  const allElements = document.querySelectorAll('*');
  const priceElements = [];

  allElements.forEach((el, i) => {
    const text = el.textContent || '';
    if (text.includes('Rp') && i < 10000) { // Limit untuk performance
      const priceMatch = text.match(/Rp\s*([\d.,]+)/);
      if (priceMatch) {
        const rect = el.getBoundingClientRect();
        const hasImg = el.querySelector('img');
        const hasLink = el.querySelector('a');

        priceElements.push({
          element: el,
          tag: el.tagName,
          class: el.className,
          price: priceMatch[0],
          hasImg: !!hasImg,
          hasLink: !!hasLink,
          width: rect.width,
          height: rect.height,
          textLength: text.length,
          textPreview: text.substring(0, 100)
        });
      }
    }
  });

  console.log(`✅ Total ${priceElements.length} elemen dengan harga ditemukan\n`);

  // Filter yang punya gambar dan link
  const productCandidates = priceElements.filter(e => e.hasImg && e.hasLink);
  console.log(`✅ ${productCandidates.length} kandidat produk (punya gambar + link)\n`);

  // Tampilkan 10 kandidat pertama
  console.log('📦 10 Kandidat Pertama:');
  console.log('-'.repeat(80));
  productCandidates.slice(0, 10).forEach((c, i) => {
    console.log(`\n${i + 1}. <${c.tag}>.${c.class}`);
    console.log(`   Price: ${c.price}`);
    console.log(`   Size: ${c.width}x${c.height}`);
    console.log(`   Text: ${c.textPreview}`);
  });

  // 2. Cari struktur parent yang mungkin adalah container produk
  console.log('\n\n📦 STEP 2: Mencari parent container...');
  const uniqueParents = new Map();

  productCandidates.slice(0, 20).forEach(c => {
    let parent = c.element;
    let depth = 0;

    // Naik ke atas sampai find reasonable container
    while (parent && depth < 5) {
      parent = parent.parentElement;
      depth++;

      if (parent) {
        const children = parent.children.length;
        const rect = parent.getBoundingClientRect();

        if (children >= 2 && children <= 50 && rect.width > 100 && rect.width < 2000) {
          const key = `${parent.tagName}.${parent.className}`;

          if (!uniqueParents.has(key)) {
            uniqueParents.set(key, {
              element: parent,
              tag: parent.tagName,
              className: parent.className,
              childrenCount: children,
              width: rect.width,
              height: rect.height,
              depth: depth
            });
          }
          break;
        }
      }
    }
  });

  console.log(`✅ ${uniqueParents.size} unique parent containers ditemukan\n`);
  console.log('Container Details:');
  console.log('-'.repeat(80));

  let count = 0;
  for (const [key, info] of uniqueParents) {
    if (count++ >= 5) break; // Show only 5

    console.log(`\n${count}. <${info.tag}>.${info.className}`);
    console.log(`   Children: ${info.childrenCount}`);
    console.log(`   Size: ${info.width}x${info.height}`);
    console.log(`   Depth from product: ${info.depth}`);
  }

  // 3. Cari semua elemen yang sangat mungkin adalah produk
  console.log('\n\n🎯 STEP 3: Mencari elemen produk dengan criteria longgar...');
  const veryLikelyProducts = [];

  allElements.forEach((el) => {
    const text = el.textContent || '';
    const rect = el.getBoundingClientRect();

    // Skip yang terlalu kecil/kecil
    if (rect.width < 50 || rect.height < 50) return;
    if (rect.width > 3000 || rect.height > 3000) return;

    // Skip hidden
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return;

    // Must have price
    if (!text.includes('Rp')) return;

    // Must have image
    const imgs = el.querySelectorAll('img');
    if (imgs.length === 0) return;

    // Must have link
    const links = el.querySelectorAll('a');
    if (links.length === 0) return;

    // Check if link goes to product
    const hasProductLink = Array.from(links).some(l => {
      const href = l.getAttribute('href') || '';
      return href.includes('/product-');
    });

    if (hasProductLink) {
      veryLikelyProducts.push({
        element: el,
        tag: el.tagName,
        class: el.className,
        textLength: text.length,
        imgCount: imgs.length,
        linkCount: links.length,
        size: `${rect.width}x${rect.height}`
      });
    }
  });

  console.log(`✅ ${veryLikelyProducts.length} elemen sangat mungkin produk\n`);

  // Group by class name
  console.log('📊 Grouping by class name:');
  console.log('-'.repeat(80));

  const classGroups = new Map();
  veryLikelyProducts.forEach(p => {
    const className = p.class || '(no class)';
    if (!classGroups.has(className)) {
      classGroups.set(className, []);
    }
    classGroups.get(className).push(p);
  });

  classGroups.forEach((products, className) => {
    console.log(`\nClass: ${className}`);
    console.log(`   Count: ${products.length}`);
    console.log(`   Sample: ${products[0].tag}, size: ${products[0].size}`);
  });

  // 4. Test extraction pada elemen pertama
  console.log('\n\n🧪 STEP 4: Test extraction pada elemen pertama...');
  if (veryLikelyProducts.length > 0) {
    const testEl = veryLikelyProducts[0].element;

    console.log('Sample Product Element:');
    console.log('-'.repeat(80));
    console.log('Tag:', testEl.tagName);
    console.log('Class:', testEl.className);
    console.log('HTML (first 500 chars):', testEl.outerHTML.substring(0, 500));

    console.log('\nExtracted Data:');
    console.log('-'.repeat(80));

    // Title
    const titleEl = testEl.querySelector('a[href*="/product-"], h1, h2, h3, h4, h5, h6');
    console.log('Title element:', titleEl);
    console.log('Title text:', titleEl?.textContent?.substring(0, 100));

    // Price
    const priceMatch = testEl.textContent.match(/Rp\s*([\d.,]+)/);
    console.log('Price:', priceMatch ? priceMatch[0] : 'Not found');

    // Images
    const imgs = testEl.querySelectorAll('img');
    console.log('Images:', imgs.length);
    imgs.forEach((img, i) => {
      console.log(`  ${i + 1}.`, img.src || img.getAttribute('data-src'));
    });

    // Links
    const links = testEl.querySelectorAll('a');
    console.log('Links:', links.length);
    links.forEach((link, i) => {
      const href = link.getAttribute('href');
      if (href && href.includes('/product-')) {
        console.log(`  ${i + 1}.`, href);
      }
    });

    // Sold count
    const soldMatch = testEl.textContent.toLowerCase().match(/(\d+(?:\.\d+)?)\s*(rb|ribu)/);
    console.log('Sold:', soldMatch ? soldMatch[0] : 'Not found');

    // Rating
    const ratingMatch = testEl.textContent.match(/(\d\.\d)/);
    console.log('Rating:', ratingMatch ? ratingMatch[0] : 'Not found');
  }

  // 5. Save hasil
  console.log('\n\n💾 Results saved to window.__SHOPEE_ANALYSIS__');
  window.__SHOPEE_ANALYSIS__ = {
    priceElements,
    productCandidates,
    uniqueParents: Array.from(uniqueParents.values()),
    veryLikelyProducts,
    classGroups: Array.from(classGroups.entries()).map(([className, products]) => ({
      className,
      count: products.length,
      sample: products[0]
    })),
    timestamp: new Date().toISOString()
  };

  console.log('\n' + '='.repeat(80));
  console.log('✨ ANALYSIS COMPLETE!');
  console.log('📊 Total elements analyzed:', allElements.length);
  console.log('💡 Check window.__SHOPEE_ANALYSIS__ for detailed results');
  console.log('='.repeat(80));
})();
