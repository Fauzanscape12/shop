/**
 * Shopee Link Format Detector
 * Untuk mencari tahu format link produk Shopee yang sebenarnya
 */

(function detectLinkFormat() {
  console.log('═══════════════════════════════════════════════════════');
  console.log('🔍 Shopee Link Format Detector');
  console.log('═══════════════════════════════════════════════════════\n');

  // Ambil beberapa elemen produk
  const productElements = document.querySelectorAll('[data-sqe="item"], .shopee-search-item-result__item, .col-xs-2-4');

  console.log(`📦 Found ${productElements.length} product elements\n`);

  if (productElements.length === 0) {
    console.error('❌ No product elements found!');
    return;
  }

  // Analisa 5 produk pertama
  const samples = Array.from(productElements).slice(0, 5);

  samples.forEach((el, index) => {
    console.log(`\n─────────────────────────────────────────────────────`);
    console.log(`Product ${index + 1}:`);
    console.log('─────────────────────────────────────────────────────\n');

    // Cari semua anchor di dalam elemen produk
    const anchors = el.querySelectorAll('a');
    console.log(`Anchors found: ${anchors.length}\n`);

    Array.from(anchors).forEach((a, i) => {
      const href = a.getAttribute('href');
      const onclick = a.getAttribute('onclick');
      const text = a.textContent?.trim().substring(0, 50);

      console.log(`  ${i + 1}. HREF: ${href}`);
      console.log(`     TEXT: ${text}${text?.length >= 50 ? '...' : ''}`);

      if (onclick) {
        console.log(`     ONCLICK: ${onclick.substring(0, 100)}...`);
      }

      // Cek apakah ada pattern ID
      if (href) {
        const patterns = [
          { name: 'itemid', regex: /itemid[=:](\d+)/i },
          { name: 'shopid', regex: /shopid[=:](\d+)/i },
          { name: 'item-id', regex: /item[-_]?id[=:](\d+)/i },
          { name: 'shop-id', regex: /shop[-_]?id[=:](\d+)/i },
          { name: 'product-XX-XX', regex: /product-(\d+)-(\d+)/ },
          { name: 'i.\d+', regex: /i\.(\d+)\./ },
          { name: 's.\d+', regex: /s\.(\d+)\./ },
        ];

        patterns.forEach(({name, regex}) => {
          const match = href.match(regex);
          if (match) {
            console.log(`     ✅ ${name}: ${match[1]}${match[2] ? ' | ' + match[2] : ''}`);
          }
        });
      }

      console.log('');
    });

    // Cek atribut data
    console.log('  DATA Attributes:');
    const dataAttrs = Array.from(el.attributes)
      .filter(attr => attr.name.startsWith('data-'))
      .slice(0, 5);

    dataAttrs.forEach(attr => {
      const value = attr.value.substring(0, 80);
      console.log(`     ${attr.name}: ${value}${value.length >= 80 ? '...' : ''}`);
    });

    console.log('');
  });

  console.log('\n═══════════════════════════════════════════════════════');
  console.log('📋 SUMMARY');
  console.log('═══════════════════════════════════════════════════════\n');

  // Cari format link yang paling umum
  const allAnchors = document.querySelectorAll('[data-sqe="item"] a, .shopee-search-item-result__item a, .col-xs-2-4 a');

  const linkFormats = {
    '/product-XX-XX': 0,
    'onclick handler': 0,
    'other format': 0,
    'no link': 0
  };

  Array.from(allAnchors).forEach(a => {
    const href = a.getAttribute('href');
    const onclick = a.getAttribute('onclick');

    if (href && href.includes('/product-')) {
      linkFormats['/product-XX-XX']++;
    } else if (onclick && (onclick.includes('itemid') || onclick.includes('shopid'))) {
      linkFormats['onclick handler']++;
    } else if (href) {
      linkFormats['other format']++;
    } else {
      linkFormats['no link']++;
    }
  });

  console.log('Link Format Distribution:');
  Object.entries(linkFormats).forEach(([format, count]) => {
    const pct = ((count / allAnchors.length) * 100).toFixed(1);
    console.log(`  ${format}: ${count} (${pct}%)`);
  });

  console.log('\n═══════════════════════════════════════════════════════\n');

  console.log('💡 Next Steps:');
  console.log('  1. Cek format link yang paling umum di atas');
  console.log('  2. Update script untuk mendukung format tersebut');
  console.log('  3. Atau gunakan onclick handler jika ada');
  console.log('\n');
})();
