/**
 * Auto-Test Script untuk ShopeeMax
 * Berjalan otomatis setiap halaman refresh
 * Mendeteksi error dan melaporkan ke console
 */

import { useEffect } from 'react';

export const AutoTest = () => {
  useEffect(() => {
    console.log('═══════════════════════════════════════════════════════');
    console.log('🧪 ShopeeMax Auto-Test Running...');
    console.log('═══════════════════════════════════════════════════════\n');

    // Tunggu 5 detik untuk extension inisialisasi
    const testTimer = setTimeout(() => {
      runTests();
    }, 5000);

    return () => clearTimeout(testTimer);
  }, []);

  return null; // Component ini tidak render apa-apa
};

/**
 * Jalankan semua test
 */
function runTests() {
  console.log('📍 Current URL:', window.location.href);
  console.log('📅 Time:', new Date().toLocaleString('id-ID'));
  console.log('');

  const results = {
    extensionLoaded: false,
    widgetExists: false,
    productsFound: 0,
    hasErrors: false,
    errors: [] as string[]
  };

  // Test 1: Cek extension variables
  console.log('📍 TEST 1: Extension Variables');
  try {
    const hasVariables = typeof window.capturedProductDetails !== 'undefined';
    console.log('   window.capturedProductDetails:', hasVariables ? '✅ EXISTS' : '❌ NOT FOUND');

    if (hasVariables) {
      const size = window.capturedProductDetails.size;
      console.log('   Cached products:', size);
      results.extensionLoaded = true;
    } else {
      results.errors.push('Extension variables not found');
      results.hasErrors = true;
    }
  } catch (err) {
    console.error('   ❌ Error:', err);
    results.errors.push(`Extension check error: ${err}`);
    results.hasErrors = true;
  }
  console.log('');

  // Test 2: Cek widget
  console.log('📍 TEST 2: Widget Status');
  try {
    const widget = document.getElementById('shopeemax-search-widget');
    console.log('   Widget element:', widget ? '✅ FOUND' : '❌ NOT FOUND');

    if (widget) {
      const rect = widget.getBoundingClientRect();
      const isVisible = rect.width > 0 && rect.height > 0;
      console.log('   Widget visible:', isVisible ? 'YES' : 'NO (hidden)');

      if (isVisible) {
        const text = widget.textContent || '';
        const hasProducts = /\d+/.test(text) && !text.includes('Tidak ada produk');
        console.log('   Has product data:', hasProducts ? 'YES' : 'NO');

        if (hasProducts) {
          const match = text.match(/(\d+)/);
          results.productsFound = match ? parseInt(match[1]) : 0;
          console.log('   Product count:', results.productsFound);
          results.widgetExists = true;
        } else {
          results.errors.push('Widget exists but shows "Tidak ada produk"');
          results.hasErrors = true;
        }
      } else {
        results.errors.push('Widget element found but not visible');
        results.hasErrors = true;
      }
    } else {
      results.errors.push('Widget element not found');
      results.hasErrors = true;
    }
  } catch (err) {
    console.error('   ❌ Error:', err);
    results.errors.push(`Widget check error: ${err}`);
    results.hasErrors = true;
  }
  console.log('');

  // Test 3: Cek DOM elements
  console.log('📍 TEST 3: DOM Elements');
  try {
    const products = document.querySelectorAll('[data-sqe="item"]');
    console.log('   Products with data-sqe="item":', products.length);
    results.productsFound = Math.max(results.productsFound, products.length);
  } catch (err) {
    console.error('   ❌ Error:', err);
  }
  console.log('');

  // Test 4: Cek console errors
  console.log('📍 TEST 4: Console Errors (Manual)');
  console.log('   💡 Cek apakah ada tulisan MERAH di Console tab');
  console.log('   💡 Screenshot error dan kirim ke developer\n');

  // Summary
  console.log('═══════════════════════════════════════════════════════');
  console.log('📊 TEST SUMMARY');
  console.log('═══════════════════════════════════════════════════════\n');

  if (!results.hasErrors && results.productsFound > 0) {
    console.log('✅ ALL TESTS PASSED!');
    console.log('');
    console.log('   Extension Status:');
    console.log('   - Extension: ✅ Running');
    console.log('   - Widget: ✅ Visible with data');
    console.log(`   - Products: ✅ ${results.productsFound} items`);
    console.log('');
    console.log('🎉 Extension working correctly!\n');
  } else {
    console.log('❌ TESTS FAILED!');
    console.log('');
    console.log('   Issues:');
    results.errors.forEach((err, i) => {
      console.log(`   ${i + 1}. ${err}`);
    });
    console.log('');
    console.log('📋 Action Required:');
    console.log('   1. Copy seluruh Console output');
    console.log('   2. Screenshot Console (termasuk error merah)');
    console.log('   3. Kirim ke developer\n');
  }

  console.log('═══════════════════════════════════════════════════════\n');

  // Expose hasil ke window untuk debug
  if (typeof window !== 'undefined') {
    (window as any).shopeeMaxTestResults = {
      timestamp: new Date().toISOString(),
      url: window.location.href,
      ...results
    };
    console.log('💡 Debug info exposed to: window.shopeeMaxTestResults');
  }
}

// Auto-run test saat mount
export default AutoTest;
