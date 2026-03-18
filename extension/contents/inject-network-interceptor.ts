/**
 * 🔌 EARLY NETWORK INTERCEPTOR
 * Inject SEBELUM page load untuk menangkap API calls sejak awal
 *
 * Run at: document_start (sebelum DOM render)
 */

// Setup network interception IMMEDIATELY
(function() {
  'use strict';

  console.log('[ShopeeMax] 🔌 Early network interceptor loaded');

  // Create global storage for API products
  if (!(window as any).shopeemaxCapturedProducts) {
    (window as any).shopeemaxCapturedProducts = [];

    // Intercept fetch
    const originalFetch = window.fetch;

    window.fetch = function(...args: any[]) {
      const [url, options] = args;

      return originalFetch.apply(this, args as any)
        .then(async (response) => {
          // Log semua API calls untuk debug
          if (typeof url === 'string') {
            if (url.includes('shopee.co.id/api/v4/search')) {
              console.log('[ShopeeMax] 🎯 API Search call detected!');

              try {
                const clonedResponse = response.clone();
                const data = await clonedResponse.json();

                console.log('[ShopeeMax] 📦 API Response received!');
                console.log('Structure:', {
                  hasData: !!data?.data,
                  hasItems: !!data?.data?.items,
                  hasSections: !!data?.data?.sections,
                  totalItems: data?.data?.items?.length || data?.data?.sections?.length || 0
                });

                // Extract products
                if (data && data.data) {
                  let items: any[] = [];

                  // Sections format
                  if (data.data.sections && Array.isArray(data.data.sections)) {
                    console.log('[ShopeeMax] 📦 Using sections format');
                    data.data.sections.forEach((section: any, idx: number) => {
                      if (section.data?.item && Array.isArray(section.data.item)) {
                        console.log(`[ShopeeMax]   Section ${idx}: ${section.data.item.length} items`);
                        items = items.concat(section.data.item);
                      }
                    });
                  }
                  // Items format
                  else if (data.data.items && Array.isArray(data.data.items)) {
                    console.log('[ShopeeMax] 📦 Using items array format');
                    items = data.data.items;
                  }
                  // Root array
                  else if (Array.isArray(data.data)) {
                    console.log('[ShopeeMax] 📦 Using root array format');
                    items = data.data;
                  }

                  // Process items
                  if (items.length > 0) {
                    console.log(`[ShopeeMax] ✅ Found ${items.length} items, extracting...`);

                    items.forEach((item: any, idx: number) => {
                      const product = item.item_basic || item;

                      if (product && product.itemid && product.shopid) {
                        // Cek duplikat
                        const exists = (window as any).shopeemaxCapturedProducts.some(
                          (p: any) => p.itemid === product.itemid && p.shopid === product.shopid
                        );

                        if (!exists) {
                          (window as any).shopeemaxCapturedProducts.push(product);

                          // Log first 3 products
                          if (idx < 3) {
                            console.log(`[ShopeeMax] 📦 Product ${idx + 1}:`, {
                              itemid: product.itemid,
                              shopid: product.shopid,
                              name: product.name?.substring(0, 30) + '...',
                              shop_name: product.shop_name || 'MISSING'
                            });
                          }
                        }
                      }
                    });

                    console.log(`[ShopeeMax] 📊 Total captured: ${(window as any).shopeemaxCapturedProducts.length} products`);

                    // Expose juga sebagai capturedAPIProducts untuk compatibility
                    (window as any).capturedAPIProducts = (window as any).shopeemaxCapturedProducts;

                  } else {
                    console.warn('[ShopeeMax] ⚠️ No items in API response');
                  }
                }

              } catch (err) {
                console.error('[ShopeeMax] ❌ Error parsing API response:', err);
              }
            }
          }

          return response;
        })
        .catch((error) => {
          return originalFetch.apply(this, args as any);
        });
    };

    // Also intercept XMLHttpRequest
    const originalOpen = XMLHttpRequest.prototype.open;
    const originalSend = XMLHttpRequest.prototype.send;

    XMLHttpRequest.prototype.open = function(method: string, url: string | URL) {
      (this as any)._url = url.toString();
      return originalOpen.apply(this, arguments as any);
    };

    XMLHttpRequest.prototype.send = function() {
      this.addEventListener('load', function() {
        if ((this as any)._url && (this as any)._url.includes('shopee.co.id/api/v4/search')) {
          console.log('[ShopeeMax] 🎯 XHR API Search call detected!');

          try {
            const data = JSON.parse(this.responseText);

            console.log('[ShopeeMax] 📦 XHR Response received!');
            console.log('Structure:', {
              hasData: !!data?.data,
              hasItems: !!data?.data?.items,
              hasSections: !!data?.data?.sections
            });

            if (data && data.data) {
              let items: any[] = [];

              if (data.data.sections && Array.isArray(data.data.sections)) {
                console.log('[ShopeeMax] 📦 XHR: Using sections format');
                data.data.sections.forEach((section: any) => {
                  if (section.data?.item && Array.isArray(section.data.item)) {
                    items = items.concat(section.data.item);
                  }
                });
              } else if (data.data.items && Array.isArray(data.data.items)) {
                console.log('[ShopeeMax] 📦 XHR: Using items array format');
                items = data.data.items;
              }

              if (items.length > 0) {
                console.log(`[ShopeeMax] ✅ XHR: Found ${items.length} items`);

                items.forEach((item: any) => {
                  const product = item.item_basic || item;
                  const exists = (window as any).shopeemaxCapturedProducts.some(
                    (p: any) => p.itemid === product.itemid && p.shopid === product.shopid
                  );

                  if (!exists) {
                    (window as any).shopeemaxCapturedProducts.push(product);
                  }
                });

                console.log(`[ShopeeMax] 📊 XHR: Total ${(window as any).shopeemaxCapturedProducts.length} products`);
              }
            }
          } catch (err) {
            console.error('[ShopeeMax] ❌ Error parsing XHR:', err);
          }
        }
      });

      return originalSend.apply(this, arguments as any);
    };

    console.log('[ShopeeMax] ✅ Network interception setup complete!');
  }

})();
