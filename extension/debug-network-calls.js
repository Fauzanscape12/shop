/**
 * 🔍 AGGRESSIVE NETWORK DEBUGGER
 * Script ini akan MENANGKAP SEMUA fetch dan XHR calls tanpa filter
 *
 * Cara pakai:
 * 1. Copy semua kode ini
 * 2. Paste ke Console (F12)
 * 3. Tekan Enter
 * 4. Scroll halaman Shopee
 * 5. Lihat SEMUA network calls yang muncul
 */

(function() {
  'use strict';

  console.log('='.repeat(70));
  console.log('🔍 AGGRESSIVE NETWORK DEBUGGER STARTED');
  console.log('Menangkap SEMUA network calls...');
  console.log('='.repeat(70));

  // ============================================
  // 1. INTERCEPT FETCH (ALL CALLS!)
  // ============================================
  const originalFetch = window.fetch;

  window.fetch = function(...args) {
    const url = args[0];

    // Log SEMUA fetch calls
    console.log('📡 FETCH CALL:', {
      url: url,
      type: typeof url
    });

    return originalFetch.apply(this, args)
      .then(response => {
        // Cek apakah API Shopee
        if (typeof url === 'string') {
          if (url.includes('shopee')) {
            console.log('✅ SHOPEE API DETECTED!');
            console.log('   URL:', url);

            // Clone dan parse
            response.clone().json().then(data => {
              console.log('   Response structure:', {
                hasData: !!data?.data,
                keys: Object.keys(data || {})
              });

              // Cek items
              if (data?.data?.items) {
                console.log('   ✅ HAS ITEMS:', data.data.items.length);
              }
              if (data?.data?.sections) {
                console.log('   ✅ HAS SECTIONS:', data.data.sections.length);
              }
            }).catch(() => {
              console.log('   ⚠️ Not JSON response');
            });
          }
        }

        return response;
      })
      .catch(error => {
        console.error('❌ FETCH ERROR:', url, error);
        return originalFetch.apply(this, args);
      });
  };

  // ============================================
  // 2. INTERCEPT XHR (ALL CALLS!)
  // ============================================
  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function(method, url) {
    this._url = url.toString();
    this._method = method;

    // Log SEMUA XHR calls
    console.log('📡 XHR CALL:', {
      method: method,
      url: url.toString()
    });

    return originalOpen.apply(this, arguments);
  };

  XMLHttpRequest.prototype.send = function() {
    this.addEventListener('load', function() {
      const url = this._url;

      if (url.includes('shopee')) {
        console.log('✅ SHOPEE XHR DETECTED!');
        console.log('   URL:', url);

        try {
          const data = JSON.parse(this.responseText);
          console.log('   Response structure:', {
            hasData: !!data?.data,
            keys: Object.keys(data || {})
          });

          if (data?.data?.items) {
            console.log('   ✅ HAS ITEMS:', data.data.items.length);
          }
          if (data?.data?.sections) {
            console.log('   ✅ HAS SECTIONS:', data.data.sections.length);
          }
        } catch (e) {
          console.log('   ⚠️ Not JSON response');
        }
      }
    });

    return originalSend.apply(this, arguments);
  };

  console.log('='.repeat(70));
  console.log('✅ Debugger aktif! Sekarang scroll halaman untuk trigger API calls...');
  console.log('='.repeat(70);

})();
