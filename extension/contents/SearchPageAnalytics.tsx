/**
 * ShopeeMax Analytics Extension - STANDALONE VERSION
 * Tidak perlu backend! Semua data tersimpan di localStorage extension.
 *
 * Fitur:
 * - Network Interception (API data)
 * - DOM Scraping (fallback)
 * - Export CSV
 * - Save ke LocalStorage
 * - View History
 */

import React, { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import type { PlasmoCSConfig } from 'plasmo';

export const config: PlasmoCSConfig = {
  matches: [
    'https://shopee.co.id/search*',
    'https://shopee.co.id/*-cat.*',
    'https://shopee.co.id/all_categories*'
  ],
  all_frames: false,
  run_at: "document_start", // CRITICAL: Run BEFORE page loads!
};

interface ProductData {
  id: string;
  title: string;
  price: number;
  sold: number;
  rating: number;
  image: string;
  shopLocation: string;      // Lokasi toko (kota)
  ad: boolean;
  reviewCount: number;       // Jumlah ulasan
  postingDate: string;       // Tanggal posting produk
  trendPercentage: number;   // Persentase tren (+/-)
  salesPerMonth: number;     // Perkiraan penjualan per bulan
  link?: string;
}

interface SummaryData {
  totalItems: number;
  totalSales: number;
  totalRevenue: number;
  avgMonthlyRevenue: number;
  revenue30Days: number;
  salesTrend: number;
  dataSource?: 'api' | 'dom';
}

interface SavedSearch {
  id: string;
  keyword: string;
  timestamp: number;
  products: ProductData[];
  summary: SummaryData;
}

// Global flags
let widgetInjected = false;
let widgetRoot: any = null;

// ============================================
// 🎯 PRODUCT DETAIL FETCHER
// ============================================

/**
 * Fetch detail produk dari Shopee API
 * Mendapatkan data lengkap termasuk review count dan tanggal upload
 */
const fetchProductDetail = async (itemid: string, shopid: string): Promise<any | null> => {
  try {
    const key = `${itemid}-${shopid}`;

    // Cek apakah sudah ada di cache
    if (capturedProductDetails.has(key)) {
      console.log(`[ShopeeMax] ✅ Using cached detail for ${key}`);
      return capturedProductDetails.get(key);
    }

    // Shopee Product Detail API endpoint
    const apiUrl = `https://shopee.co.id/api/v4/product/get_product_detail?itemid=${itemid}&shopid=${shopid}`;

    console.log(`[ShopeeMax] 🌐 Fetching product detail: ${key}`);

    // Tambahkan cookie untuk authentication
    const response = await fetch(apiUrl, {
      headers: {
        'Cookie': document.cookie,
        'Referer': window.location.href,
        'User-Agent': navigator.userAgent
      }
    });

    if (!response.ok) {
      console.warn(`[ShopeeMax] ⚠️ Failed to fetch detail for ${key}:`, response.status);
      return null;
    }

    const data = await response.json();

    if (data && data.data && data.data.item) {
      const item = data.data.item;

      const detail = {
        itemid: item.itemid || item.id,
        shopid: item.shopid,
        cmt_count: item.cmt_count || 0,
        historical_sold: item.historical_sold || 0,
        created_time: item.created_time || 0,
        description: item.description || '',
        rating_star: item.item_rating?.rating_star || 0,
        rating_count: item.item_rating?.rating_count || 0,
      };

      // Cache hasilnya
      capturedProductDetails.set(key, detail);

      console.log(`[ShopeeMax] ✅ Fetched detail for ${key}:`, {
        reviews: detail.cmt_count,
        created: new Date(detail.created_time * 1000).toLocaleDateString('id-ID')
      });

      return detail;
    }

    return null;
  } catch (error) {
    console.error(`[ShopeeMax] ❌ Error fetching product detail:`, error);
    return null;
  }
};

/**
 * Fetch detail untuk multiple produk (batch)
 * Limit untuk menghindari terlalu banyak request
 */
const fetchMultipleProductDetails = async (products: ProductData[], limit: number = 10): Promise<void> => {
  console.log(`[ShopeeMax] 🌐 Fetching details for ${Math.min(limit, products.length)} products...`);

  // Ekstrak itemid dan shopid dari link produk
  // Support 2 format:
  // - Format baru (2025): /...-i.{shopid}.{itemid}
  // - Format lama: /product-{shopid}-{itemid}
  const productIdentifiers = products
    .filter(p => p.link)
    .slice(0, limit)
    .map(p => {
      // Coba format baru dulu
      let match = p.link?.match(/-i\.(\d+)\.(\d+)/);
      // Jika tidak ketemu, coba format lama
      if (!match) {
        match = p.link?.match(/product-(\d+)-(\d+)/);
      }

      if (match) {
        return {
          shopid: match[1],
          itemid: match[2],
          link: p.link
        };
      }
      return null;
    })
    .filter(Boolean) as Array<{shopid: string, itemid: string, link: string}>;

  console.log(`[ShopeeMax] 📦 Found ${productIdentifiers.length} valid product identifiers`);

  // Fetch dengan batching (3 request paralel)
  const batchSize = 3;
  for (let i = 0; i < productIdentifiers.length; i += batchSize) {
    const batch = productIdentifiers.slice(i, i + batchSize);

    await Promise.all(
      batch.map(async ({shopid, itemid}) => {
        await fetchProductDetail(itemid, shopid);
      })
    );

    // Delay antar batch untuk menghindari rate limiting
    if (i + batchSize < productIdentifiers.length) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  console.log(`[ShopeeMax] ✅ Finished fetching details. Total cached: ${capturedProductDetails.size}`);
};

// ============================================
// 💾 LOCALSTORAGE DATABASE
// ============================================

const STORAGE_KEY = 'shopemax_history';
const MAX_HISTORY = 50; // Max save 50 searches

/**
 * Simpan data ke localStorage
 */
const saveToLocalStorage = (keyword: string, products: ProductData[], summary: SummaryData): boolean => {
  try {
    // Load existing history
    const history = getLocalStorage();

    // Create new entry
    const newEntry: SavedSearch = {
      id: `search-${Date.now()}`,
      keyword,
      timestamp: Date.now(),
      products,
      summary,
    };

    // Add to beginning (newest first)
    history.unshift(newEntry);

    // Limit to MAX_HISTORY
    const limitedHistory = history.slice(0, MAX_HISTORY);

    // Save to localStorage
    localStorage.setItem(STORAGE_KEY, JSON.stringify(limitedHistory));

    console.log('[ShopeeMax] 💾 Saved to localStorage:', keyword);
    return true;
  } catch (error) {
    console.error('[ShopeeMax] ❌ Error saving to localStorage:', error);
    return false;
  }
};

/**
 * Load semua history dari localStorage
 */
const getLocalStorage = (): SavedSearch[] => {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (!data) return [];

    const parsed = JSON.parse(data);
    return parsed || [];
  } catch (error) {
    console.error('[ShopeeMax] ❌ Error loading from localStorage:', error);
    return [];
  }
};

/**
 * Delete entry dari localStorage
 */
const deleteFromLocalStorage = (id: string): boolean => {
  try {
    const history = getLocalStorage();
    const filtered = history.filter(entry => entry.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
    console.log('[ShopeeMax] 🗑️ Deleted:', id);
    return true;
  } catch (error) {
    console.error('[ShopeeMax] ❌ Error deleting from localStorage:', error);
    return false;
  }
};

/**
 * Clear semua history
 */
const clearLocalStorage = (): boolean => {
  try {
    localStorage.removeItem(STORAGE_KEY);
    console.log('[ShopeeMax] 🗑️ Cleared all history');
    return true;
  } catch (error) {
    console.error('[ShopeeMax] ❌ Error clearing localStorage:', error);
    return false;
  }
};

// ============================================
// 🎯 NETWORK INTERCEPTION (NEW!)
// ============================================

interface ShopeeAPIProduct {
  itemid: string;
  shopid: string;
  name: string;
  image: string;
  images: string[];
  price: number;
  price_min_before_discount?: number;
  original_price?: number;
  sold: number;
  historical_sold?: number;
  show_discount?: number;
  discount?: number;
  item_rating: {
    rating_star: number;
    rating_count: number[];
  };
  shop_name: string;
  is_ad?: boolean;
  catid: string;
  liked_count?: number;
  cmt_count?: number;
  stock?: number;
}

let capturedAPIProducts: ShopeeAPIProduct[] = [];
let capturedProductDetails: Map<string, any> = new Map(); // itemid+shopid -> detail data
let networkInterceptionSetup = false;

// Expose to window for debugging
if (typeof window !== 'undefined') {
  (window as any).capturedAPIProducts = capturedAPIProducts;
  (window as any).capturedProductDetails = capturedProductDetails;
  console.log('[ShopeeMax] 🔍 Debug: capturedAPIProducts exposed to window.capturedAPIProducts');
}

/**
 * Setup Network Interception untuk Shopee API calls
 * Ini akan capture data LEBIH LENGKAP dari DOM parsing
 */
const setupNetworkInterception = () => {
  if (networkInterceptionSetup) {
    console.log('[ShopeeMax] 🌐 Network interception already setup');
    return;
  }

  console.log('[ShopeeMax] 🌐 Setting up network interception...');

  // Intercept fetch API
  const originalFetch = window.fetch;

  window.fetch = function(...args: any[]) {
    const [url, options] = args;

    return originalFetch.apply(this, args)
      .then(async (response) => {
        const urlString = typeof url === 'string' ? url : url.toString();

        // Cek jika request ke Shopee search API
        if (urlString.includes('shopee.co.id/api/v4/search')) {
          try {
            // Clone response untuk read body
            const clonedResponse = response.clone();
            const data = await clonedResponse.json();

            console.log('[ShopeeMax] 🔍 API Response structure:', {
              hasData: !!data?.data,
              hasSections: !!data?.data?.sections,
              hasItems: !!data?.data?.items,
              keys: data ? Object.keys(data) : []
            });

            // Extract products dari API response
            // Support MULTIPLE response formats!
            if (data && data.data) {
              let items: any[] = [];

              // Format 1: New 2025 format dengan sections
              if (data.data.sections && Array.isArray(data.data.sections)) {
                console.log('[ShopeeMax] ✅ Using sections format');
                data.data.sections.forEach((section: any) => {
                  if (section.data && section.data.item && Array.isArray(section.data.item)) {
                    items = items.concat(section.data.item);
                  }
                });
              }
              // Format 2: Direct items array (old format / network.txt format)
              else if (data.data.items && Array.isArray(data.data.items)) {
                console.log('[ShopeeMax] ✅ Using items array format');
                items = data.data.items;
              }
              // Format 3: items at root level
              else if (Array.isArray(data.data)) {
                console.log('[ShopeeMax] ✅ Using root array format');
                items = data.data;
              }

              // Process items
              if (items.length > 0) {
                console.log(`[ShopeeMax] 🎯 Found ${items.length} items in API response`);

                items.forEach((item: any) => {
                  // Extract item_basic if exists (standard format)
                  const productData = item.item_basic || item;

                  if (productData && productData.itemid && productData.shopid) {
                    const exists = capturedAPIProducts.some(
                      p => p.itemid === productData.itemid && p.shopid === productData.shopid
                    );

                    if (!exists) {
                      capturedAPIProducts.push(productData);
                      console.log(`[ShopeeMax] 📦 Added product: ${productData.name?.substring(0, 30)}... | Shop: ${productData.shop_name || 'Unknown'}`);
                    }
                  }
                });

                console.log(`[ShopeeMax] 📦 Total API products captured: ${capturedAPIProducts.length}`);
              }
            }
          } catch (err) {
            console.error('[ShopeeMax] ❌ Error parsing API response:', err);
          }
        }

        // 🎯 BARU: Cek jika request ke Shopee PRODUCT DETAIL API
        // Berbagai endpoint yang digunakan Shopee untuk detail produk
        const productDetailEndpoints = [
          'shopee.co.id/api/v4/product/get_product_detail',
          'shopee.co.id/api/v4/item/get',
          'shopee.co.id/api/v4/product/detail',
        ];

        if (productDetailEndpoints.some(endpoint => urlString.includes(endpoint))) {
          try {
            const clonedResponse = response.clone();
            const data = await clonedResponse.json();

            console.log('[ShopeeMax] 🎯 Product Detail API captured:', {
              url: urlString,
              hasData: !!data?.data,
              hasItem: !!data?.data?.item,
              keys: data ? Object.keys(data) : []
            });

            // Extract detail produk
            if (data && data.data && data.data.item) {
              const item = data.data.item;
              const itemid = item.itemid || item.id;
              const shopid = item.shopid;

              if (itemid && shopid) {
                const key = `${itemid}-${shopid}`;

                // Simpan detail produk
                capturedProductDetails.set(key, {
                  itemid,
                  shopid,
                  cmt_count: item.cmt_count, // Jumlah review/comment
                  historical_sold: item.historical_sold,
                  created_time: item.created_time, // Timestamp upload
                  description: item.description,
                  attributes: item.attributes,
                  // Data penting lainnya
                  rating_star: item.item_rating?.rating_star,
                  rating_count: item.item_rating?.rating_count,
                });

                console.log(`[ShopeeMax] ✅ Captured detail for product ${key}:`, {
                  reviews: item.cmt_count,
                  created_time: item.created_time,
                  rating: item.item_rating?.rating_star
                });
              }
            }
          } catch (err) {
            console.error('[ShopeeMax] ❌ Error parsing product detail API:', err);
          }
        }

        // Return original response
        return response;
      })
      .catch((error) => {
        // Jika error, return original fetch
        return originalFetch.apply(this, args);
      });
  };

  // Intercept XMLHttpRequest (XHR)
  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function(method: string, url: string | URL) {
    this._url = url.toString();
    return originalOpen.apply(this, arguments as any);
  };

  XMLHttpRequest.prototype.send = function() {
    this.addEventListener('load', function() {
      if (this._url && this._url.includes('shopee.co.id/api/v4/search')) {
        try {
          const data = JSON.parse(this.responseText);

          console.log('[ShopeeMax] 🔍 XHR API Response structure:', {
            hasData: !!data?.data,
            hasSections: !!data?.data?.sections,
            hasItems: !!data?.data?.items,
            keys: data ? Object.keys(data) : []
          });

          if (data && data.data) {
            let items: any[] = [];

            // Format 1: sections
            if (data.data.sections && Array.isArray(data.data.sections)) {
              console.log('[ShopeeMax] ✅ XHR: Using sections format');
              data.data.sections.forEach((section: any) => {
                if (section.data && section.data.item && Array.isArray(section.data.item)) {
                  items = items.concat(section.data.item);
                }
              });
            }
            // Format 2: items array
            else if (data.data.items && Array.isArray(data.data.items)) {
              console.log('[ShopeeMax] ✅ XHR: Using items array format');
              items = data.data.items;
            }
            // Format 3: root array
            else if (Array.isArray(data.data)) {
              console.log('[ShopeeMax] ✅ XHR: Using root array format');
              items = data.data;
            }

            if (items.length > 0) {
              console.log(`[ShopeeMax] 🎯 XHR: Found ${items.length} items`);

              items.forEach((item: any) => {
                const productData = item.item_basic || item;

                if (productData && productData.itemid && productData.shopid) {
                  const exists = capturedAPIProducts.some(
                    p => p.itemid === productData.itemid && p.shopid === productData.shopid
                  );

                  if (!exists) {
                    capturedAPIProducts.push(productData);
                    console.log(`[ShopeeMax] 📦 XHR: Added ${productData.name?.substring(0, 30)}...`);
                  }
                }
              });

              console.log(`[ShopeeMax] 📦 XHR: Total ${capturedAPIProducts.length} products`);
            }
          }
        } catch (err) {
          console.error('[ShopeeMax] ❌ Error parsing XHR response:', err);
        }
      }
    });

    return originalSend.apply(this, arguments as any);
  };

  networkInterceptionSetup = true;
  console.log('[ShopeeMax] ✅ Network interception setup complete!');
};

// ============================================
// 🔌 INITIALIZE NETWORK INTERCEPTION
// ============================================
// Panggil setupNetworkInterception setelah didefinisikan
(function setupNetworkInterceptionInit() {
  console.log('[ShopeeMax] 🌐 Setting up network interception...');
  setupNetworkInterception();
  console.log('[ShopeeMax] ✅ Network interception ready!');
})();

/**
 * Convert API product data ke ProductData format
 */
const convertAPIProductToProductData = (apiProduct: ShopeeAPIProduct, index: number): ProductData => {
  // Extract image URL
  const imageUrl = apiProduct.image
    ? `https://cf.shopee.co.id/file/${apiProduct.image}`
    : '';

  // Calculate price (API returns in 1/100000 Rupiah)
  const price = apiProduct.price ? apiProduct.price / 100000 : 0;

  // Use historical_sold if available (more accurate)
  const sold = apiProduct.historical_sold || apiProduct.sold || 0;

  // Extract rating with MULTIPLE fallbacks
  let rating = 0;

  // Priority 1: item_rating.rating_star (standard format)
  if (apiProduct.item_rating?.rating_star && typeof apiProduct.item_rating.rating_star === 'number') {
    rating = apiProduct.item_rating.rating_star;
  }
  // Priority 2: Direct rating_star field
  else if ((apiProduct as any).rating_star && typeof (apiProduct as any).rating_star === 'number') {
    rating = (apiProduct as any).rating_star;
  }
  // Priority 3: Try to extract from cmt_count as approximation (some products don't have rating)
  else if (apiProduct.cmt_count && apiProduct.cmt_count > 0) {
    // Estimate rating based on comment count (rough approximation)
    rating = 4.0; // Default moderate rating
    console.warn('[ShopeeMax] ⚠️ No rating found, using estimated 4.0 for product:', apiProduct.itemid);
  }

  // Validate rating range
  if (rating < 0 || rating > 5) {
    console.warn('[ShopeeMax] ⚠️ Invalid rating:', rating, 'for product:', apiProduct.itemid);
    rating = 0;
  }

  // Extract title with COMPREHENSIVE validation and CLEANING
  let title = '';

  // Priority 1: name field
  if (apiProduct.name && typeof apiProduct.name === 'string' && apiProduct.name.trim().length > 0) {
    title = apiProduct.name.trim();
  }
  // Priority 2: title field (some APIs use this)
  else if ((apiProduct as any).title && typeof (apiProduct as any).title === 'string') {
    title = (apiProduct as any).title.trim();
  }

  // CLEAN TITLE: Remove any unwanted suffixes from API data
  // Sometimes API also includes extra info in name field

  // Split at "Rp" if it appears (sometimes API includes price in name)
  const rpIndex = title.indexOf('Rp');
  if (rpIndex > 20) {  // Only if "Rp" appears after at least 20 chars
    title = title.substring(0, rpIndex).trim();
  }

  // Remove trailing numbers, ratings, etc
  title = title.replace(/\s*\d+\.\d+\s*$/g, '').trim();  // Remove "4.9"
  title = title.replace(/\s*RB\+$/gi, '').trim();  // Remove "RB+"
  title = title.replace(/\s*\+$/g, '').trim();  // Remove trailing "+"
  title = title.replace(/\s*Terjual.*$/gi, '').trim();  // Remove "Terjual..."
  title = title.replace(/\s*\d{3,}\+.*$/g, '').trim();  // Remove "1000+..."

  // Validate title
  if (title.length < 5) {
    console.warn('[ShopeeMax] ⚠️ Short/missing title for product:', apiProduct.itemid, '→', title);
    // Try to construct fallback title
    title = `Product ${apiProduct.itemid}`;
  }

  // Truncate if too long (max 100 chars)
  if (title.length > 100) {
    title = title.substring(0, 97) + '...';
  }

  const product: ProductData = {
    id: `api-${apiProduct.itemid}-${apiProduct.shopid}`,
    title: title,
    price: price,
    sold: sold,
    rating: rating,
    image: imageUrl,
    shopLocation: 'Unknown', // API tidak menyediakan lokasi
    ad: !!apiProduct.is_ad,
    reviewCount: apiProduct.cmt_count || 0, // Comment count sebagai review count proxy
    postingDate: 'Unknown', // API tidak menyediakan tanggal posting
    trendPercentage: 0, // Calculate later
    link: `/product-${apiProduct.shopid}-${apiProduct.itemid}`,
  };

  // Enhanced debug log for first 5 products
  if (index < 5) {
    console.log(`[ShopeeMax] 📦 API Product ${index + 1}:`, {
      id: product.id,
      title: product.title.substring(0, 40) + (product.title.length > 40 ? '...' : ''),
      rating: product.rating,
      sold: product.sold,
      price: product.price,
      ad: product.ad,
      reviewCount: product.reviewCount
    });
  }

  return product;
};

/**
 * Scrape products dengan DOM ONLY approach
 * Simple dan reliable seperti versi awal
 */
const scrapeProductsHybrid = (): { products: ProductData[], source: 'dom' } => {
  console.log('[ShopeeMax] 🔄 Starting DOM scraping...');

  const domProducts = scrapeProductsFromDOM();

  if (domProducts.length === 0) {
    console.error('[ShopeeMax] ❌ No products found via DOM scraping');
    console.error('[ShopeeMax] 💡 Try scrolling down or refresh the page');
  } else {
    console.log(`[ShopeeMax] ✅ Successfully scraped ${domProducts.length} products from DOM`);
  }

  return { products: domProducts, source: 'dom' };
};

// ============================================
// 🤖 SMART PRODUCT DETECTOR (AI-BASED)
// ============================================

interface ProductCandidate {
  element: Element;
  score: number;
  title?: string;
  price?: number;
  sold?: number;
  rating?: number;
  image?: string;
  shopName?: string;
  link?: string;
  isAd?: boolean;
}

/**
 * Smart Product Detector - Mendeteksi produk berdasarkan pattern dan scoring
 * Tidak bergantung pada CSS selector spesifik
 */
const scrapeProductsFromDOM = (): ProductData[] => {
  console.log('[ShopeeMax] 🤖 Starting Smart Product Detection...');

  const products: ProductData[] = [];

  try {
    // ============================================
    // STEP 1: Find All Product Candidates
    // ============================================
    const candidates = findProductCandidates();
    console.log(`[ShopeeMax] 🔍 Found ${candidates.length} product candidates`);

    if (candidates.length === 0) {
      console.log('[ShopeeMax] ❌ No product candidates found. DOM structure might have changed.');
      return products;
    }

    // ============================================
    // STEP 2: Score and Filter Candidates
    // ============================================
    const scoredCandidates = candidates.map(c => ({
      ...c,
      score: calculateProductScore(c)
    }))
    .filter(c => c.score >= 50) // Minimum score threshold
    .sort((a, b) => b.score - a.score);

    console.log(`[ShopeeMax] 📊 ${scoredCandidates.length} candidates passed threshold (score >= 50)`);

    // ============================================
    // STEP 3: Extract Product Data
    // ============================================
    const seen = new Set<string>();

    scoredCandidates.forEach((candidate, index) => {
      try {
        // Extract data dengan smart extraction
        const productData = extractProductData(candidate, index);

        // Deduplication berdasarkan title dan price
        const dedupKey = `${productData.title}-${productData.price}`;
        if (!seen.has(dedupKey) && productData.price > 0 && productData.title.length > 10) {
          seen.add(dedupKey);
          products.push(productData);

          if (products.length <= 3) {
            console.log(`[ShopeeMax] ✅ Product ${products.length}:`, {
              title: productData.title.substring(0, 30),
              price: productData.price,
              shopLocation: productData.shopLocation,
              score: candidate.score,
              sold: productData.sold,
              ad: productData.ad,
              reviewCount: productData.reviewCount,
              trend: productData.trendPercentage + '%'
            });
          }
        }
      } catch (err) {
        console.error(`[ShopeeMax] ❌ Error extracting product ${index}:`, err);
      }
    });

    console.log(`[ShopeeMax] 🎉 Successfully extracted ${products.length} unique products`);

  } catch (error) {
    console.error('[ShopeeMax] 💥 Fatal error in smart detection:', error);
  }

  return products;
};

/**
 * Find all potential product candidates from DOM
 * Uses PRECISE SELECTORS based on Shopee's actual DOM structure
 */
const findProductCandidates = (): ProductCandidate[] => {
  const candidates: ProductCandidate[] = [];

  // Strategy 1: Gunakan selector yang tepat (paling cepat)
  // UPDATE 2025: Shopee menggunakan class yang berbeda-beda
  const preciseSelectors = [
    // Selector baru 2025 (lebih spesifik)
    'div[class*="shopee-search-item-result"]',
    'div[class*="col-xs-2-4"]',
    'div[class*="shopee-search-item"]',
    '[data-sqe="item"]',  // Shopee's official item attribute
    '.shopee-search-item-result__item',
    '.col-xs-2-4.shopee-search-item-result__item'
  ];

  for (const selector of preciseSelectors) {
    const elements = document.querySelectorAll(selector);
    console.log(`[ShopeeMax] 🔍 Testing selector "${selector}": ${elements.length} elements`);

    if (elements.length > 0) {
      // Filter: hanya ambil yang punya harga dan gambar
      const validElements = Array.from(elements).filter(el => {
        const text = el.textContent || '';
        const hasPrice = /Rp\s*[\d.,]+/.test(text);
        const hasImage = el.querySelector('img') !== null;
        return hasPrice && hasImage;
      });

      console.log(`[ShopeeMax] 📊 Filter result: ${validElements.length} valid items`);

      if (validElements.length > 0) {
        console.log(`[ShopeeMax] ✅ Using selector "${selector}": ${validElements.length} valid items`);

        validElements.forEach((el) => {
          candidates.push({
            element: el,
            score: 0,
          });
        });

        return candidates; // Return immediately if found
      }
    }
  }

  // Strategy 2: Fallback ke heuristics (jika selector tidak work)
  console.log('[ShopeeMax] ⚠️ Precise selectors failed, using fallback...');

  // Optimasi: Cari di container produk dulu
  const productContainers = [
    ...document.querySelectorAll('.shopee-search-item-result__item'),
    ...document.querySelectorAll('[class*="col-xs-2"]'),
    ...document.querySelectorAll('[class*="shopee-search-item"]'),
  ];

  if (productContainers.length > 0) {
    console.log(`[ShopeeMax] 📦 Found ${productContainers.length} potential product containers`);

    productContainers.forEach((el) => {
      const text = el.textContent || '';
      const hasPrice = /Rp\s*[\d.,]+/.test(text);
      const hasImage = el.querySelector('img') !== null;

      if (hasPrice && hasImage) {
        candidates.push({
          element: el,
          score: 0,
        });
      }
    });

    if (candidates.length > 0) {
      console.log(`[ShopeeMax] ✅ Fallback found ${candidates.length} candidates`);
      return candidates;
    }
  }

  // Strategy 3: SUPER FALLBACK - Scan semua elemen (lebih agresif)
  console.log('[ShopeeMax] 🔍 Using super fallback (scanning all elements)...');

  const allElements = document.querySelectorAll('div, a, article, section');
  const processed = new Set<Element>();

  console.log(`[ShopeeMax] 🔍 Scanning ${allElements.length} elements...`);

  allElements.forEach((el) => {
    if (processed.has(el)) return;

    const text = el.textContent || '';
    // Loosen text length requirement
    if (text.length < 10 || text.length > 5000) return;

    const hasPrice = /Rp\s*[\d.,]+/.test(text);
    if (!hasPrice) return;

    const hasImage = el.querySelector('img') !== null;
    if (!hasImage) return;

    const hasLink = el.tagName === 'A' || el.querySelector('a') !== null;
    if (!hasLink) return;

    const rect = el.getBoundingClientRect();
    // Reduce minimum size requirement
    if (rect.width < 50 || rect.height < 50) return;

    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return;

    candidates.push({
      element: el,
      score: 0,
    });
    processed.add(el);
  });

  console.log(`[ShopeeMax] 📊 Super fallback found ${candidates.length} candidates`);

  console.log(`[ShopeeMax] 📦 Fallback found ${candidates.length} candidates`);

  return candidates;
};

/**
 * Evaluate if an element is a product candidate
 * (DEPRECATED - Now using link-based approach)
 */
const evaluateProductCandidate = (element: Element): boolean => {
  // Fallback check sederhana
  const text = element.textContent || '';
  const hasPrice = /Rp\s*[\d.,]+/.test(text);
  const hasImage = element.querySelector('img') !== null;

  return hasPrice && hasImage;
};

/**
 * Calculate confidence score for a product candidate
 * Higher score = more likely to be a real product
 * ADAPTED FOR SHOPEE'S ACTUAL STRUCTURE
 */
const calculateProductScore = (candidate: ProductCandidate): number => {
  let score = 0;
  const element = candidate.element;
  const text = element.textContent?.trim() || '';
  const textLower = text.toLowerCase();

  // Base score untuk kandidat
  score += 30;

  // Has product image (critical)
  const images = element.querySelectorAll('img');
  if (images.length > 0) score += 20;

  // Has price (critical)
  if (/Rp\s*[\d.,]+/.test(text)) score += 20;

  // Has any link (critical - Shopee tidak selalu pakai /product-)
  if (element.querySelector('a')) score += 15;

  // Has reasonable text length
  if (text.length > 20 && text.length < 2000) score += 10;

  // Has sold count (bonus)
  if (/terjual|sold|[0-9]+\+|rb|ribu/i.test(text)) score += 5;

  // Has rating (bonus)
  if (/(\d\.\d)|⭐|★/i.test(text)) score += 2;

  // Bonus: Has data-sqe="item" attribute (Shopee's official item marker)
  if (element.hasAttribute('data-sqe') && element.getAttribute('data-sqe') === 'item') {
    score += 10;
  }

  // Check for ad indicators (reduce score)
  if (textLower.includes('disponsori') ||
      textLower.includes('sponsored') ||
      textLower.includes('iklan') ||
      textLower.includes('ads')) {
    score -= 5;
    candidate.isAd = true;
  }

  return Math.min(100, Math.max(0, score)); // Clamp between 0-100
};

/**
 * Extract product data from a scored candidate
 * Uses smart extraction methods
 */
const extractProductData = (candidate: ProductCandidate, index: number): ProductData => {
  const element = candidate.element;
  const text = element.textContent || '';

  // Extract title - CLEAN VERSION without price/rating/sold info
  let title = '';
  const titleCandidates = [
    element.querySelector('a[href*="/product-"]'),
    element.querySelector('h1, h2, h3, h4, h5, h6'),
    element.querySelector('[class*="title"]'),
    element.querySelector('a'),
  ];

  for (const titleEl of titleCandidates) {
    if (titleEl) {
      let rawTitle = titleEl.textContent?.trim() || titleEl.getAttribute('title') || '';

      // CLEAN TITLE: Remove price, rating, sold count, location, etc.
      // Shopee 2025 format: "NamaProdukRpXXXXDiscountRatingSoldLokasi"

      // Pattern 1: Split at "Rp" (price indicator)
      const rpIndex = rawTitle.indexOf('Rp');
      if (rpIndex > 10) {  // Only if "Rp" appears after at least 10 chars
        rawTitle = rawTitle.substring(0, rpIndex).trim();
      }

      // Pattern 2: Split at numbers like "94.900" (price without Rp prefix)
      const priceMatch = rawTitle.match(/([A-Za-z\s]{10,})\s*(\d{1,4}[\.\d{3}]*\d{3})/);
      if (priceMatch && priceMatch.index > 0) {
        rawTitle = rawTitle.substring(0, priceMatch.index).trim();
      }

      // Pattern 3: Remove percentage discounts like "-27%"
      rawTitle = rawTitle.replace(/-\d+%$/, '').trim();

      // Pattern 4: Remove rating patterns like "4.9" at end
      rawTitle = rawTitle.replace(/\s*\d\.\d+\s*$/, '').trim();

      // Pattern 5: Remove common Shopee suffixes
      const unwantedSuffixes = [
        'Pilih Lokal',
        'RB+ Terjual',
        'Terjual/ Bulan',
        'Terjual',
        '+ Terjual',
        '3-7 Hari',
        '2-5 Hari',
        'COD',
        'Star+',
        '\+'
      ];

      for (const suffix of unwantedSuffixes) {
        if (rawTitle.endsWith(suffix)) {
          rawTitle = rawTitle.substring(0, rawTitle.length - suffix.length).trim();
        }
        // Also check with space before suffix
        const suffixWithSpace = ' ' + suffix;
        if (rawTitle.endsWith(suffixWithSpace)) {
          rawTitle = rawTitle.substring(0, rawTitle.length - suffixWithSpace.length).trim();
        }
      }

      // Validate title length
      if (rawTitle.length > 10 && rawTitle.length < 300) {
        title = rawTitle;
        console.log('[ShopeeMax] 📝 Title extracted:', title.substring(0, 50) + '...');
        break;
      }
    }
  }

  // Extract price dengan ROBUST multi-strategy approach
  let price = 0;

  // Strategy 1: Cari harga di element span terpisah (most reliable)
  const priceSpans = Array.from(candidate.element.querySelectorAll('span'))
    .filter(span => {
      const text = span.textContent || '';
      // Cari span yang berisi angka dengan titik pemisah ribuan
      return /^\d{1,3}(\.\d{3})+$/.test(text.trim());
    });

  if (priceSpans.length > 0) {
    const priceText = priceSpans[0].textContent.trim();
    const cleaned = priceText.replace(/\./g, '');
    const parsed = parseInt(cleaned, 10);
    if (parsed >= 1000 && parsed <= 100000000) {
      price = parsed;
    }
  }

  // Strategy 2: Jika tidak ketemu, gunakan regex (fallback)
  if (price === 0) {
    // Cari semua pattern harga
    const allMatches = text.match(/Rp[\d\.]+/gi);

    if (allMatches) {
      // Parse semua matches dan filter yang reasonable
      const validPrices = allMatches.map(match => {
        const numMatch = match.replace(/Rp\s*/, '');
        const cleaned = numMatch.replace(/\./g, '');
        const parsed = parseInt(cleaned, 10);

        // Filter: 1000 - 100.000.000 DAN cleaned length <= 7
        // (max 7 digit = 9.999.999, untuk hindari "610010")
        if (parsed >= 1000 && parsed <= 100000000 && cleaned.length <= 7) {
          return parsed;
        }
        return 0;
      }).filter(p => p > 0);

      // Ambil harga valid pertama
      if (validPrices.length > 0) {
        price = validPrices[0];
      }
    }
  }

  // Extract sold count - SHOPEE NEW FORMAT 2025
  // Format baru: "...Rp6.500-24%4.9389 Terjual/ Bulan..."
  // Rating dan sold digabung: 4.9389 → rating: 4.9, sold: 389
  let sold = 0;

  // Strategy 1: Format baru - rating dan sold concatenated sebelum "Terjual"
  const terjualIndex = text.toLowerCase().indexOf('terjual');

  if (terjualIndex > 0) {
    // Ambil ~15 karakter sebelum "terjual"
    const beforeTerjual = text.substring(Math.max(0, terjualIndex - 15), terjualIndex).trim();

    // Cari pattern rating + sold yang digabung: "4.9389"
    const ratingSoldMatch = beforeTerjual.match(/(\d\.\d)(\d+)$/);

    if (ratingSoldMatch) {
      const soldNum = parseInt(ratingSoldMatch[2], 10);

      // Validasi: angka harus reasonable (1 - 100000)
      if (soldNum > 0 && soldNum <= 100000) {
        sold = soldNum;
        console.log('[ShopeeMax] ✅ Sold (new format concatenated):', sold, 'from:', beforeTerjual);
      }
    }

    // Strategy 1b: Jika pattern concatenated tidak ditemukan, cari angka biasa
    if (sold === 0) {
      const soldMatch = beforeTerjual.match(/(\d+)\s*$/);

      if (soldMatch) {
        const soldNum = parseInt(soldMatch[1], 10);

        if (soldNum > 0 && soldNum <= 100000) {
          sold = soldNum;
          console.log('[ShopeeMax] ✅ Sold (new format simple):', sold, 'from:', beforeTerjual);
        }
      }
    }
  }

  // Strategy 2: Fallback ke format lama (RB, ribu, dll) jika format baru gagal
  if (sold === 0) {
    const oldPatterns = [
      /(\d+(?:\.\d+)?)\s*rb\+?/i,
      /(\d+(?:\.\d+)?)\s*ribu/i,
      /(\d+(?:,\d+)?)\s*telah\s*terjual/i,
      /terjual\s*(\d+)/,
      /(\d+)\s*\+/,
      /(\d+(?:\.\d+)?)[kK]/
    ];

    for (const pattern of oldPatterns) {
      const match = text.toLowerCase().match(pattern);
      if (match) {
        let soldNum = parseFloat(match[1].replace(',', '.'));
        if (match[0].toLowerCase().includes('rb') || match[0].toLowerCase().includes('ribu')) {
          soldNum *= 1000;
        } else if (match[0].toLowerCase().endsWith('k')) {
          soldNum *= 1000;
        }
        sold = Math.round(soldNum);
        console.log('[ShopeeMax] ✅ Sold (old format):', sold, 'from pattern:', match[0]);
        break;
      }
    }
  }

  // Extract rating dengan ROBUST pattern
  let rating = 0;

  // Strategy: Split teks berdasarkan "RB", lalu cari rating di bagian akhir
  // Pattern: Harga...RatingRB+...
  const rbIndex = text.indexOf('RB');

  if (rbIndex > 0) {
    // Ambil 10 karakter sebelum "RB" untuk cari rating
    const beforeRB = text.substring(Math.max(0, rbIndex - 10), rbIndex);

    // Cari pattern rating di text sebelum RB
    const ratingMatch = beforeRB.match(/(\d\.\d+)$/);

    if (ratingMatch) {
      const r = parseFloat(ratingMatch[1]);
      // Validasi: rating harus 1.0 - 5.0
      if (r >= 1.0 && r <= 5.0) {
        rating = r;
      }
    }
  }

  // Fallback: Cari elemen rating jika regex tidak menemukan
  if (rating === 0) {
    const ratingEl = element.querySelector('[class*="rating"], [class*="star"], [class*="Rating"]');
    if (ratingEl) {
      const r = parseFloat(ratingEl.textContent?.trim());
      if (!isNaN(r) && r >= 1.0 && r <= 5.0) {
        rating = r;
      }
    }
  }

  // Extract image
  let image = '';
  const imgEl = element.querySelector('img');
  if (imgEl) {
    image = imgEl.getAttribute('src') ||
            imgEl.getAttribute('data-src') ||
            imgEl.getAttribute('data-original') ||
            '';
  }

  // Extract shop location
  let shopLocation = 'Unknown';

  // Strategy 1: Cari elemen dengan class/attribute spesifik lokasi
  const locationSelectors = [
    '[class*="location"]',
    '[class*="shop-location"]',
    '[class*="seller-location"]',
    '[data-sqe="shop_location"]',
    '.shop-location',
    '.seller-location',
  ];

  for (const selector of locationSelectors) {
    const locEl = element.querySelector(selector);
    if (locEl) {
      const locText = locEl.textContent?.trim() || '';
      if (locText.length >= 3 && locText.length <= 50 &&
          !locText.includes('Rp') &&
          !locText.includes('Terjual') &&
          !locText.includes('Beli')) {
        shopLocation = locText;
        console.log('[ShopeeMax] 📍 Location found via selector:', selector, '→', shopLocation);
        break;
      }
    }
  }

  // Strategy 2: Cari text location dengan pattern kota Indonesia
  if (shopLocation === 'Unknown') {
    const locationKeywords = [
      'Jakarta', 'Bandung', 'Surabaya', 'Medan', 'Bekasi', 'Tangerang', 'Depok',
      'Semarang', 'Palembang', 'Makassar', 'South Tangerang', 'Batam', 'Bogor',
      'Pekanbaru', 'Bandar Lampung', 'Malang', 'Padang', 'Denpasar', 'Samarinda',
      'Tasikmalaya', 'Pontianak', 'Cimahi', 'Balikpapan', 'Jambi', 'Surakarta',
      'Banjarmasin', 'Cirebon', 'Kupang', 'Magelang', 'Ambon', 'Manado',
      'Yogyakarta', 'Solo', 'Gresik', 'Sidoarjo', 'Blitar', 'Kediri', 'Mojokerto',
      'Probolinggo', 'Pasuruan', 'Madiun', 'Banyuwangi', 'Jember', 'Lumajang',
      'Kediri', 'Tulungagung', 'Trenggalek', 'Nganjuk', 'Magetan',
      'Ponorogo', 'Pacitan', 'Bojonegoro', 'Tuban', 'Lamongan',
      'Bangkalan', 'Sampang', 'Pamekasan', 'Sumenep', 'Kudus', 'Pati', 'Rembang',
      'Blora', 'Jepara', 'Demak', 'Kendal', 'Batang', 'Pekalongan',
      'Pemalang', 'Tegal', 'Brebes', 'Cilacap', 'Banyumas', 'Purbalingga', 'Banjarnegara',
      'Kebumen', 'Purworejo', 'Wonosobo', 'Temanggung',
      'Banten', 'Tangerang Selatan', 'Bekasi Barat', 'Bekasi Timur', 'Bekasi Utara',
      'Bekasi Selatan', 'Bekasi Pusat', 'Jakarta Barat', 'Jakarta Timur',
      'Jakarta Selatan', 'Jakarta Utara', 'Jakarta Pusat',
      'Kab.', 'Kota', 'Jawa', 'Sumatera', 'Kalimantan', 'Sulawesi'
    ];

    // Cari di seluruh text element
    const allElements = Array.from(element.querySelectorAll('*'));
    for (const el of allElements) {
      const text = el.textContent?.trim() || '';

      // Skip jika element terlalu besar atau kecil
      if (text.length < 3 || text.length > 100) continue;

      // Hapus pattern estimasi pengiriman
      let cleanText = text
        .replace(/\d+\s*-\s*\d+\s*hari/gi, '')
        .replace(/\d+\s*-\s*\d+\s*Hari/gi, '')
        .replace(/\d+\s*hari/gi, '')
        .replace(/\d+\s*Hari/gi, '')
        .replace(/\d+H/gi, '')
        .replace(/\d+\s*RB\+/gi, '')
        .trim();

      // Cek apakah text mengandung nama kota
      for (const city of locationKeywords) {
        if (cleanText.toLowerCase().includes(city.toLowerCase()) &&
            !cleanText.includes('Rp') &&
            !cleanText.includes('Terjual') &&
            !cleanText.includes('Beli') &&
            cleanText.length < 50) {

          // Extract location name bersih
          let location = cleanText.trim();
          location = location.replace(/^(Dari|Dikirim|Ke|Kota|Kabupaten)\s*/i, '');
          location = location.replace(/\s*(Dari|Dikirim|Ke)$/i, '');

          if (location.length >= 3 && location.length <= 50) {
            shopLocation = location;
            console.log('[ShopeeMax] 📍 Location found:', shopLocation, '(from:', text, ')');
            break;
          }
        }
      }
      if (shopLocation !== 'Unknown') break;
    }
  }

  // Strategy 3: Coba dari API data jika ada
  if (shopLocation === 'Unknown' && link) {
    const linkMatch = link.match(/-i\.(\d+)\.(\d+)/);
    if (linkMatch) {
      const shopid = linkMatch[1];
      const itemid = linkMatch[2];
      const detailKey = `${itemid}-${shopid}`;

      if (capturedProductDetails && capturedProductDetails.has(detailKey)) {
        const detail = capturedProductDetails.get(detailKey);

        // Cek apakah ada data shop location di API response
        if (detail.shop_location) {
          shopLocation = detail.shop_location;
          console.log('[ShopeeMax] 📍 Location from API:', shopLocation);
        } else if (detail.shop_name) {
          // Extract kota dari shop name jika ada
          const shopName = detail.shop_name;
          for (const city of locationKeywords) {
            if (shopName.toLowerCase().includes(city.toLowerCase())) {
              shopLocation = `${city} (dari nama toko)`;
              console.log('[ShopeeMax] 📍 Location extracted from shop name:', shopLocation);
              break;
            }
          }
        }
      }
    }
  }

  // Extract review count
  let reviewCount = 0;

  // Strategy 1: Cari pattern angka di dekat rating/bintang
  // DOM Shopee: rating count biasanya dekat dengan bintang
  const ratingElements = element.querySelectorAll('[class*="rating"], [class*="star"], [class*="review"]');
  for (const ratEl of ratingElements) {
    const ratText = ratEl.textContent?.trim() || '';

    // Cari angka dalam kurung
    const parenMatch = ratText.match(/\((\d+)\)/);
    if (parenMatch) {
      const count = parseInt(parenMatch[1], 10);
      if (count > 0 && count < 10000000) {
        reviewCount = count;
        console.log('[ShopeeMax] ⭐ Review found (paren):', reviewCount);
        break;
      }
    }

    // Cari pattern "123 (4.5)" - angka sebelum kurung
    const beforeParen = ratText.match(/(\d+)\s*\(/);
    if (beforeParen) {
      const count = parseInt(beforeParen[1], 10);
      if (count > 0 && count < 10000000) {
        reviewCount = count;
        console.log('[ShopeeMax] ⭐ Review found (before paren):', reviewCount);
        break;
      }
    }
  }

  // Strategy 2: Scan semua elemen untuk pattern review
  if (reviewCount === 0) {
    for (const el of allElements) {
      const elText = el.textContent?.trim() || '';

      // Skip yang terlalu panjang
      if (elText.length > 50) continue;

      // Pattern umum
      const patterns = [
        /\((\d+)\)\s*\(/,  // (123)( - rating dengan count
        /\((\d+)\s*rating/i,
        /(\d+)\s*\(\s*\d+\.\d/i,  // 123 (4.5
        /\((\d+)\)\s*\*/,
        /(\d+)\s*ulasan/i,
        /(\d+)\s*review/i,
      ];

      for (const pattern of patterns) {
        const match = elText.match(pattern);
        if (match) {
          const count = parseInt(match[1], 10);
          if (count > 0 && count < 10000000) {
            reviewCount = count;
            console.log('[ShopeeMax] ⭐ Review found:', reviewCount, 'from:', elText);
            break;
          }
        }
      }
      if (reviewCount > 0) break;
    }
  }

  // Extract posting date
  let postingDate = 'Unknown';

  // Strategy 1: Cari elemen kecil yang mengandung tanggal (biasanya badge/label kecil)
  for (const el of allElements) {
    const elText = el.textContent?.trim() || '';
    const rect = el.getBoundingClientRect();

    // Fokus pada element kecil (label style)
    if (rect.width > 0 && rect.width < 200 && rect.height < 100 && elText.length > 3 && elText.length < 80) {
      // Pattern spesifik Shopee
      if (elText.match(/Ditambahkan/) || elText.match(/Added/)) {
        postingDate = elText.replace(/Ditambahkan\s*/i, '').replace(/Added\s*/i, '').trim();
        console.log('[ShopeeMax] 📅 Date found (label):', postingDate);
        break;
      }
    }
  }

  // Strategy 2: Scan semua text untuk pattern tanggal
  if (postingDate === 'Unknown') {
    for (const el of allElements) {
      const elText = el.textContent?.trim() || '';

      if (elText.length < 50) {
        // Pattern Indonesia
        const indoPatterns = [
          /(\d{1,2})\s*(Januari|Feb|Mar|Apr|Mei|Jun|Jul|Ags|Sep|Okt|Nov|Des)\s*(\d{4})/i,
          /(\d{1,2})\s*-\s*(\d{1,2})\s*-\s*(\d{4})/,
          /baru\s+saja/i,
          /kemarin/i,
          /\d+\s*hari\s*yang\s*lalu/i,
        ];

        for (const pattern of indoPatterns) {
          if (elText.match(pattern)) {
            postingDate = elText;
            console.log('[ShopeeMax] 📅 Date found (pattern):', postingDate);
            break;
          }
        }
        if (postingDate !== 'Unknown') break;
      }
    }
  }

  // Extract link
  // Update 2025: Shopee menggunakan format /...-i.{shopid}.{itemid}
  const linkEl = element.querySelector('a[href*="/"]');
  const link = linkEl?.getAttribute('href') || '';

  // 🎯 BARU: Cek apakah ada data detail produk dari API
  // Jika ada, gunakan data tersebut untuk reviewCount dan postingDate yang lebih akurat
  if (link) {
    // Support 2 format link Shopee:
    // 1. Format baru (2025): /...-i.{shopid}.{itemid}
    // 2. Format lama: /product-{shopid}-{itemid}
    let linkMatch = link.match(/-i\.(\d+)\.(\d+)/);  // Format baru
    if (!linkMatch) {
      linkMatch = link.match(/product-(\d+)-(\d+)/);  // Format lama
    }

    if (linkMatch) {
      const shopid = linkMatch[1];
      const itemid = linkMatch[2];
      const detailKey = `${itemid}-${shopid}`;

      if (capturedProductDetails.has(detailKey)) {
        const detail = capturedProductDetails.get(detailKey);

        console.log(`[ShopeeMax] ✅ Using API detail for ${detailKey}`);

        // Gunakan data dari API
        if (detail.cmt_count > 0) {
          reviewCount = detail.cmt_count;
          console.log(`[ShopeeMax] ⭐ Review from API: ${reviewCount}`);
        }

        if (detail.created_time > 0) {
          // Convert Unix timestamp ke tanggal Indonesia
          const date = new Date(detail.created_time * 1000);
          postingDate = date.toLocaleDateString('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
          });
          console.log(`[ShopeeMax] 📅 Date from API: ${postingDate}`);
        }

        // Update rating jika lebih akurat
        if (detail.rating_star > 0 && rating === 0) {
          rating = detail.rating_star;
        }
      }
    }
  }

  // Detect ads (check for "Ad", "Iklan", "Disponsori" labels)
  let isAd = false;

  // Strategy 1: Cari element dengan atribut ad spesifik
  const adSelectors = [
    '[data-sqe="ad"]',  // Shopee's ad attribute
    '.shopee-ad-card',
    '.sponsored-item',
    '[class*="sponsored"]',
  ];
  for (const sel of adSelectors) {
    const adEl = element.querySelector(sel) || element.closest(sel);
    if (adEl) {
      isAd = true;
      console.log('[ShopeeMax] 💰 Ad detected via selector:', sel);
      break;
    }
  }

  // Strategy 2: Cari label ad yang lebih spesifik (STANDALONE, bukan dalam text lain)
  if (!isAd) {
    const adKeywords = ['Ad', 'Iklan', 'Disponsori', 'Sponsored', 'Ads'];

    for (const el of allElements) {
      const elText = el.textContent?.trim() || '';
      const className = el.className || '';

      // Hanya anggap sebagai iklan jika:
      // 1. Element size kecil (badge style)
      const rect = el.getBoundingClientRect();
      if (rect.width < 100 && rect.height < 50) {
        for (const keyword of adKeywords) {
          // Exact match atau mengandung keyword
          if (elText.toLowerCase() === keyword.toLowerCase() ||
              elText.toLowerCase().startsWith(keyword.toLowerCase()) ||
              (className.toLowerCase().includes(keyword.toLowerCase()))) {
            isAd = true;
            console.log('[ShopeeMax] 💰 Ad detected via badge:', keyword, elText);
            break;
          }
        }
      }
      if (isAd) break;
    }
  }

  // Calculate trend percentage (berdasarkan rating dan sold)
  // Higher rating + high sales = uptrend (green)
  // Lower rating = downtrend (red)
  let trendPercentage = 0;

  if (rating > 0 && sold > 0) {
    // Base calculation: rating * 20% + (log(sold) * 10%)
    const ratingFactor = (rating / 5) * 20; // Max 20% from rating
    const soldFactor = Math.log10(sold + 1) * 10; // Max ~50% from sales
    trendPercentage = Math.round(ratingFactor + soldFactor);

    // Cap at reasonable range: -50% to +100%
    trendPercentage = Math.max(-50, Math.min(100, trendPercentage));

    // Jika rating rendah (< 3.5), jadikan negatif
    if (rating < 3.5) {
      trendPercentage = -Math.abs(trendPercentage);
    }
  } else if (sold === 0 && rating === 0) {
    // No data = neutral
    trendPercentage = 0;
  } else if (rating > 0 && sold === 0) {
    // Rating only = mild positive/negative
    trendPercentage = Math.round((rating - 3.5) * 20);
  }

  // Calculate sales per month (perkiraan dari total sold)
  // Asumsi: data sold adalah historical total, kita estimasi per bulan
  let salesPerMonth = 0;
  if (sold > 0) {
    // Perkiraan kasar: jika sold > 1000, estimasi 10% per bulan
    // jika sold < 1000, estimasi 20% per bulan
    const monthlyRate = sold > 1000 ? 0.1 : 0.2;
    salesPerMonth = Math.round(sold * monthlyRate);

    // Minimum 1 per bulan jika ada sales
    if (salesPerMonth < 1 && sold > 0) {
      salesPerMonth = 1;
    }
  }

  return {
    id: `prod-${Date.now()}-${index}-${link.replace(/[^a-zA-Z0-9]/g, '')}`,
    title: title.substring(0, 100),
    price,
    sold,
    rating,
    image,
    shopLocation,
    ad: isAd,
    reviewCount,
    postingDate,
    trendPercentage,
    salesPerMonth,
    link,
  };
};

// ============================================
// 📊 Calculate summary metrics
// ============================================
const calculateSummary = (products: ProductData[], source: 'api' | 'dom' = 'dom'): SummaryData => {
  // JANGAN filter iklan - gunakan semua produk yang ter-scrape
  // const nonAdProducts = products.filter(p => !p.ad);
  const totalItems = products.length;
  const totalSales = products.reduce((sum, p) => sum + p.sold, 0);
  const totalRevenue = products.reduce((sum, p) => sum + (p.price * p.sold), 0);

  // Estimate monthly revenue (30 days)
  const revenue30Days = totalRevenue * 0.3;
  const avgMonthlyRevenue = totalItems > 0 ? revenue30Days / totalItems : 0;

  // Sales trend
  const avgRating = products.reduce((sum, p) => sum + p.rating, 0) / totalItems || 0;
  const salesTrend = avgRating > 4.5 ? 15.5 : avgRating > 4.0 ? 5.2 : -2.1;

  // Hitung jumlah produk beriklan
  const adCount = products.filter(p => p.ad).length;

  const summary = {
    totalItems,
    totalSales,
    totalRevenue,
    avgMonthlyRevenue,
    revenue30Days,
    salesTrend,
    dataSource: source,
  };

  console.log('[ShopeeMax] 📈 Summary:', summary);
  console.log(`[ShopeeMax] 📊 Total: ${totalItems}, Ads: ${adCount}, Non-ads: ${totalItems - adCount}`);

  return summary;
};

// ============================================
// 💾 SAVE DATA (LocalStorage - Standalone)
// ============================================

/**
 * Simpan data ke localStorage (STANDALONE MODE - tidak perlu backend)
 */
const saveToStorage = (
  keyword: string,
  products: ProductData[],
  summary: SummaryData
): boolean => {
  console.log('[ShopeeMax] 💾 Saving to localStorage...', { keyword, productCount: products.length });

  const success = saveToLocalStorage(keyword, products, summary);

  if (success) {
    console.log('[ShopeeMax] ✅ Data saved successfully!');
    alert(`✅ Data berhasil disimpan!\n\nKeyword: ${keyword}\nTotal: ${products.length} produk\n\nBuka "View History" untuk melihat semua data tersimpan.`);
  } else {
    console.error('[ShopeeMax] ❌ Failed to save data');
    alert('❌ Gagal menyimpan data. Cek console untuk detail.');
  }

  return success;
};

// Export data to CSV
const exportToCSV = (products: ProductData[], keyword: string) => {
  try {
    console.log('[ShopeeMax] 📥 Exporting to CSV...', { productCount: products.length });

    if (products.length === 0) {
      alert('Tidak ada produk untuk di-export.');
      return;
    }

    // Create CSV content
    const headers = ['No', 'Nama Produk', 'Iklan', 'Ulasan', 'Lokasi', 'Diposting', 'Rating', 'Harga (Rp)', 'Terjual', 'Trend (%)', 'Gambar', 'Link'];
    const csvRows = [headers.join(',')];

    products.forEach((product, index) => {
      const row = [
        index + 1,
        // Escape quotes and wrap in quotes
        `"${product.title.replace(/"/g, '""')}"`,
        product.ad ? 'Ya' : 'Tidak',
        product.reviewCount,
        `"${product.shopLocation.replace(/"/g, '""')}"`,
        `"${product.postingDate.replace(/"/g, '""')}"`,
        product.rating > 0 ? product.rating.toFixed(1) : '0',
        product.price,
        product.sold,
        product.trendPercentage,
        product.image,
        `"https://shopee.co.id${product.link || ''}"`,
      ];
      csvRows.push(row.join(','));
    });

    const csvContent = csvRows.join('\n');

    // Add BOM for Excel UTF-8 compatibility
    const BOM = '\uFEFF';
    const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });

    // Create download link
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);

    // Filename: ShopeeMax_Keyword_YYYYMMDD_HHMMSS.csv
    const now = new Date();
    const timestamp = now.toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const safeKeyword = keyword.replace(/[^a-zA-Z0-9]/g, '_').substring(0, 30);
    const filename = `ShopeeMax_${safeKeyword}_${timestamp}.csv`;

    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    console.log('[ShopeeMax] ✅ CSV exported successfully:', filename);
    alert(`✅ Data berhasil di-export!\n\nFile: ${filename}\nTotal: ${products.length} produk`);
  } catch (error) {
    console.error('[ShopeeMax] ❌ Error exporting CSV:', error);
    alert('❌ Gagal export CSV. Cek console untuk detail.');
  }
};

// Format helpers
const formatCurrency = (value: number): string => {
  if (value >= 1000000000) {
    return `Rp ${(value / 1000000000).toFixed(1)} Miliar`;
  } else if (value >= 1000000) {
    return `Rp ${(value / 1000000).toFixed(1)} Juta`;
  }
  // Untuk harga < 1 juta, tampilkan full format (Rp 6.100, bukan Rp 6.1 Rb)
  return `Rp ${value.toLocaleString('id-ID')}`;
};

const formatNumber = (value: number): string => {
  if (value >= 1000000) {
    return `${(value / 1000000).toFixed(1)}jt`;
  } else if (value >= 1000) {
    return `${(value / 1000).toFixed(1)}rb`;
  }
  return value.toLocaleString('id-ID');
};

// Inline styles
const styles = {
  widgetContainer: {
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    borderRadius: '12px',
    padding: '20px',
    margin: '16px 0',
    color: 'white',
    boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    position: 'relative' as const,
    zIndex: 9999,
    transition: 'opacity 0.3s ease',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '16px',
  },
  title: {
    margin: 0,
    fontSize: '20px',
    fontWeight: 'bold',
  },
  subtitle: {
    fontSize: '12px',
    opacity: 0.9,
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
    gap: '12px',
    marginBottom: '16px',
  },
  card: {
    background: 'rgba(255, 255, 255, 0.15)',
    padding: '12px',
    borderRadius: '8px',
    backdropFilter: 'blur(10px)',
  },
  cardLabel: {
    fontSize: '12px',
    opacity: 0.9,
    marginBottom: '4px',
  },
  cardValue: {
    fontSize: '20px',
    fontWeight: 'bold',
    display: 'block',
  },
  buttonGroup: {
    display: 'flex',
    gap: '8px',
  },
  button: {
    padding: '12px 16px',
    background: 'white',
    color: '#667eea',
    border: 'none',
    borderRadius: '8px',
    fontWeight: 'bold',
    cursor: 'pointer',
    transition: 'all 0.2s',
    fontSize: '14px',
  },
  buttonSecondary: {
    padding: '12px 16px',
    background: 'rgba(255, 255, 255, 0.2)',
    color: 'white',
    border: '1px solid rgba(255, 255, 255, 0.3)',
    borderRadius: '8px',
    fontWeight: 'bold',
    cursor: 'pointer',
    transition: 'all 0.2s',
    fontSize: '14px',
  },
  debugInfo: {
    fontSize: '11px',
    opacity: 0.7,
    marginTop: '8px',
    fontFamily: 'monospace',
  },
};

// Summary Card Component
const SummaryCard: React.FC<{
  summary: SummaryData;
  onShowDetail: () => void;
  onSaveData: () => void;
  onExportCSV: () => void;
  onViewHistory: () => void;
  saved: boolean;
  productsCount: number;
  keyword?: string;
}> = ({ summary, onShowDetail, onSaveData, onExportCSV, onViewHistory, saved, productsCount, keyword }) => {
  // Determine page type from keyword
  const isCategory = window.location.pathname.includes('-cat.') ||
                     window.location.pathname.includes('all_categories');

  const pageLabel = isCategory ? 'Kategori' : 'Pencarian';
  const displayKeyword = keyword || (isCategory ? 'Kategori' : 'Produk');

  // Data source badge
  const dataSource = summary.dataSource || 'dom';
  const isAPIData = dataSource === 'api';

  const sourceBadge = isAPIData
    ? { bg: '#dcfce7', color: '#166534', text: '🎯 API' }
    : { bg: '#fef3c7', color: '#92400e', text: '🔍 DOM' };

  return (
    <div style={styles.widgetContainer}>
      <div style={styles.header}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <h2 style={styles.title}>📊 ShopeeMax Analytics</h2>
          <span style={{
            background: sourceBadge.bg,
            color: sourceBadge.color,
            padding: '4px 8px',
            borderRadius: '4px',
            fontSize: '11px',
            fontWeight: 'bold',
            fontFamily: 'monospace',
          }}>
            {sourceBadge.text} {isAPIData ? 'ACCURATE' : 'FALLBACK'}
          </span>
        </div>
        <span style={styles.subtitle}>
          {pageLabel}: {displayKeyword.substring(0, 30)}
          {displayKeyword.length > 30 ? '...' : ''}
        </span>
      </div>

      {summary.totalItems === 0 ? (
        <div style={{
          background: 'rgba(255,255,255,0.1)',
          padding: '12px',
          borderRadius: '8px',
          marginBottom: '16px',
          textAlign: 'center',
        }}>
          <div style={{fontSize: '14px', marginBottom: '8px'}}>
            😕 Tidak ada produk terdeteksi
          </div>
          <div style={{fontSize: '12px', opacity: 0.8}}>
            Pastikan halaman sudah termuat sepenuhnya
          </div>
          <button
            onClick={() => window.location.reload()}
            style={{
              marginTop: '8px',
              padding: '8px 16px',
              background: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '12px',
            }}
          >
            🔄 Refresh Halaman
          </button>
        </div>
      ) : (
        <>
          <div style={styles.grid}>
            <div style={styles.card}>
              <div style={styles.cardLabel}>📦 Total Item</div>
              <span style={styles.cardValue}>{summary.totalItems}</span>
            </div>

            <div style={styles.card}>
              <div style={styles.cardLabel}>🛒 Total Penjualan</div>
              <span style={styles.cardValue}>{formatNumber(summary.totalSales)}</span>
            </div>

            <div style={styles.card}>
              <div style={styles.cardLabel}>💰 Total Pendapatan</div>
              <span style={styles.cardValue}>{formatCurrency(summary.totalRevenue)}</span>
            </div>

            <div style={styles.card}>
              <div style={styles.cardLabel}>📊 Rata-rata Omset</div>
              <span style={styles.cardValue}>{formatCurrency(summary.avgMonthlyRevenue)}</span>
            </div>

            <div style={styles.card}>
              <div style={styles.cardLabel}>📈 Pendapatan 30 Hari</div>
              <span style={styles.cardValue}>{formatCurrency(summary.revenue30Days)}</span>
            </div>

            <div style={styles.card}>
              <div style={styles.cardLabel}>📊 Trend Penjualan</div>
              <span style={{
                ...styles.cardValue,
                color: summary.salesTrend > 0 ? '#4ade80' : '#f87171',
              }}>
                {summary.salesTrend > 0 ? '+' : ''}{summary.salesTrend.toFixed(2)}%
              </span>
            </div>
          </div>

          <div style={styles.buttonGroup}>
            <button
              onClick={onSaveData}
              style={{
                ...styles.buttonSecondary,
                opacity: saved ? 0.7 : 1,
                cursor: saved ? 'not-allowed' : 'pointer',
              }}
              disabled={saved}
            >
              {saved ? '✅ Tersimpan' : '💾 Simpan'}
            </button>

            <button onClick={onViewHistory} style={styles.buttonSecondary}>
              📚 History
            </button>

            <button onClick={onExportCSV} style={styles.buttonSecondary}>
              📥 Export CSV
            </button>

            <button onClick={onShowDetail} style={styles.button}>
              📋 Detail Lengkap
            </button>
          </div>
        </>
      )}

      <div style={styles.debugInfo}>
        Scanned: {productsCount} elements | Non-ad: {summary.totalItems}
      </div>
    </div>
  );
};

// Product Detail Modal Component
const ProductDetailModal: React.FC<{
  products: ProductData[];
  onClose: () => void;
}> = ({ products, onClose }) => {
  const nonAdProducts = products.filter(p => !p.ad);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [onClose]);

  return (
    <div
      style={{
        position: 'fixed' as const,
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 999999,
        padding: '20px',
        backdropFilter: 'blur(4px)',
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: 'white',
          borderRadius: '12px',
          maxWidth: '900px',
          maxHeight: '80vh',
          overflow: 'auto',
          padding: '24px',
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '20px',
          paddingBottom: '16px',
          borderBottom: '1px solid #e5e7eb',
        }}>
          <h2 style={{ margin: 0, fontSize: '24px', fontWeight: 'bold' }}>
            📊 Detail Analitik Produk
          </h2>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              fontSize: '24px',
              cursor: 'pointer',
              padding: '8px',
              color: '#6b7280',
            }}
          >
            ✕
          </button>
        </div>

        <div style={{ marginBottom: '16px', color: '#6b7280', fontSize: '14px' }}>
          Total {products.length} produk ({products.filter(p => p.ad).length} beriklan, {products.filter(p => !p.ad).length} organik)
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse' as const }}>
          <thead>
            <tr style={{ background: '#f9fafb' }}>
              <th style={{ padding: '12px', textAlign: 'left', borderBottom: '2px solid #e5e7eb', fontSize: '14px', fontWeight: '600', color: '#374151', width: '25%' }}>Produk</th>
              <th style={{ padding: '12px', textAlign: 'center', borderBottom: '2px solid #e5e7eb', fontSize: '14px', fontWeight: '600', color: '#374151', width: '6%' }}>Iklan</th>
              <th style={{ padding: '12px', textAlign: 'center', borderBottom: '2px solid #e5e7eb', fontSize: '14px', fontWeight: '600', color: '#374151', width: '8%' }}>Ulasan</th>
              <th style={{ padding: '12px', textAlign: 'left', borderBottom: '2px solid #e5e7eb', fontSize: '14px', fontWeight: '600', color: '#374151', width: '12%' }}>Lokasi</th>
              <th style={{ padding: '12px', textAlign: 'left', borderBottom: '2px solid #e5e7eb', fontSize: '14px', fontWeight: '600', color: '#374151', width: '12%' }}>Diposting</th>
              <th style={{ padding: '12px', textAlign: 'center', borderBottom: '2px solid #e5e7eb', fontSize: '14px', fontWeight: '600', color: '#374151', width: '7%' }}>Rating</th>
              <th style={{ padding: '12px', textAlign: 'right', borderBottom: '2px solid #e5e7eb', fontSize: '14px', fontWeight: '600', color: '#374151', width: '10%' }}>Harga</th>
              <th style={{ padding: '12px', textAlign: 'right', borderBottom: '2px solid #e5e7eb', fontSize: '14px', fontWeight: '600', color: '#374151', width: '8%' }}>Total</th>
              <th style={{ padding: '12px', textAlign: 'right', borderBottom: '2px solid #e5e7eb', fontSize: '14px', fontWeight: '600', color: '#374151', width: '8%' }}>/Bulan</th>
              <th style={{ padding: '12px', textAlign: 'center', borderBottom: '2px solid #e5e7eb', fontSize: '14px', fontWeight: '600', color: '#374151', width: '8%' }}>Trend</th>
            </tr>
          </thead>
          <tbody>
            {products.map((product, index) => {
              const trendColor = product.trendPercentage > 0 ? '#10b981' : // Green for uptrend
                               product.trendPercentage < 0 ? '#ef4444' : // Red for downtrend
                               '#6b7280'; // Gray for neutral

              const trendSign = product.trendPercentage > 0 ? '+' : '';

              return (
                <tr key={product.id}>
                  <td style={{ padding: '12px', borderBottom: '1px solid #e5e7eb' }}>
                    <div style={{ display: 'flex', gap: '12px', alignItems: 'start' }}>
                      {product.image && (
                        <img
                          src={product.image}
                          alt={product.title}
                          style={{ width: '60px', height: '60px', objectFit: 'cover' as const, borderRadius: '8px', flexShrink: 0 }}
                        />
                      )}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: '500', marginBottom: '4px', fontSize: '14px', color: '#111827' }}>{product.title}</div>
                        <div style={{ fontSize: '12px', color: '#9ca3af' }}>#{index + 1}</div>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '12px', textAlign: 'center', borderBottom: '1px solid #e5e7eb' }}>
                    {product.ad ? (
                      <span style={{
                        padding: '4px 8px',
                        borderRadius: '4px',
                        fontSize: '11px',
                        fontWeight: 'bold',
                        display: 'inline-block',
                        background: '#fef3c7',
                        color: '#d97706',
                      }}>IKLAN</span>
                    ) : (
                      <span style={{
                        padding: '4px 8px',
                        borderRadius: '4px',
                        fontSize: '11px',
                        fontWeight: '500',
                        display: 'inline-block',
                        background: '#e5e7eb',
                        color: '#6b7280',
                      }}>Organik</span>
                    )}
                  </td>
                  <td style={{ padding: '12px', textAlign: 'center', borderBottom: '1px solid #e5e7eb', fontSize: '13px', color: '#6b7280' }}>
                    {product.reviewCount > 0 ? formatNumber(product.reviewCount) : '-'}
                  </td>
                  <td style={{ padding: '12px', borderBottom: '1px solid #e5e7eb', fontSize: '13px', color: '#6b7280' }}>
                    {product.shopLocation}
                  </td>
                  <td style={{ padding: '12px', borderBottom: '1px solid #e5e7eb', fontSize: '12px', color: '#6b7280' }}>
                    {product.postingDate}
                  </td>
                  <td style={{ padding: '12px', textAlign: 'center', borderBottom: '1px solid #e5e7eb', fontWeight: 'bold', color: product.rating > 4.5 ? '#f59e0b' : '#6b7280' }}>
                    {product.rating > 0 ? product.rating.toFixed(1) : '-'} {product.rating > 0 ? '⭐' : ''}
                  </td>
                  <td style={{ padding: '12px', textAlign: 'right', borderBottom: '1px solid #e5e7eb', fontWeight: '500' }}>
                    {formatCurrency(product.price)}
                  </td>
                  <td style={{ padding: '12px', textAlign: 'right', borderBottom: '1px solid #e5e7eb' }}>
                    {formatNumber(product.sold)}
                  </td>
                  <td style={{ padding: '12px', textAlign: 'right', borderBottom: '1px solid #e5e7eb', fontWeight: '500', color: '#059669' }}>
                    {product.salesPerMonth > 0 ? formatNumber(product.salesPerMonth) : '-'}
                  </td>
                  <td style={{ padding: '12px', textAlign: 'center', borderBottom: '1px solid #e5e7eb' }}>
                    <span style={{
                      padding: '4px 8px',
                      borderRadius: '4px',
                      fontSize: '12px',
                      fontWeight: 'bold',
                      display: 'inline-block',
                      background: product.trendPercentage > 0 ? '#d1fae5' :
                               product.trendPercentage < 0 ? '#fee2e2' : '#e5e7eb',
                      color: trendColor,
                    }}>
                      {trendSign}{product.trendPercentage}%
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ============================================
// 📚 HISTORY VIEWER COMPONENT
// ============================================

interface HistoryViewerProps {
  onClose: () => void;
}

const HistoryViewer: React.FC<HistoryViewerProps> = ({ onClose }) => {
  const [history, setHistory] = useState<SavedSearch[]>([]);

  useEffect(() => {
    // Load history saat mount
    const data = getLocalStorage();
    setHistory(data);
  }, []);

  const handleDelete = (id: string) => {
    if (confirm('Hapus data ini dari history?')) {
      deleteFromLocalStorage(id);
      setHistory(getLocalStorage());
    }
  };

  const handleClearAll = () => {
    if (confirm('Hapus SEMUA history? Tindakan ini tidak bisa dibatalkan.')) {
      clearLocalStorage();
      setHistory([]);
    }
  };

  const handleExportEntry = (entry: SavedSearch) => {
    exportToCSV(entry.products, entry.keyword);
  };

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div
      style={{
        position: 'fixed' as const,
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 999999,
        padding: '20px',
        backdropFilter: 'blur(4px)',
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: 'white',
          borderRadius: '12px',
          maxWidth: '1000px',
          maxHeight: '85vh',
          overflow: 'auto',
          padding: '24px',
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
          width: '100%',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '20px',
          paddingBottom: '16px',
          borderBottom: '1px solid #e5e7eb',
        }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '24px', fontWeight: 'bold' }}>
              📚 History Penelusuran
            </h2>
            <p style={{ margin: '4px 0 0 0', color: '#6b7280', fontSize: '14px' }}>
              {history.length} data tersimpan di localStorage
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            {history.length > 0 && (
              <button
                onClick={handleClearAll}
                style={{
                  padding: '8px 16px',
                  background: '#ef4444',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: 'bold',
                }}
              >
                🗑️ Hapus Semua
              </button>
            )}
            <button
              onClick={onClose}
              style={{
                background: 'none',
                border: 'none',
                fontSize: '24px',
                cursor: 'pointer',
                padding: '8px',
                color: '#6b7280',
              }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* History List */}
        {history.length === 0 ? (
          <div style={{
            textAlign: 'center',
            padding: '60px 20px',
            color: '#9ca3af',
          }}>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>📭</div>
            <div style={{ fontSize: '18px', marginBottom: '8px' }}>Belum ada history</div>
            <div style={{ fontSize: '14px' }}>
              Data yang Anda simpan akan muncul di sini
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {history.map((entry) => (
              <div
                key={entry.id}
                style={{
                  background: '#f9fafb',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px',
                  padding: '16px',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
                onClick={() => {
                  // Buka ProductDetailModal terpisah untuk menghindari circular dependency
                  setHistoryDetailProducts(entry.products);
                  setShowHistoryDetail(true);
                  setShowHistory(false);
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                      <span style={{
                        background: entry.summary.dataSource === 'api' ? '#dcfce7' : '#fef3c7',
                        color: entry.summary.dataSource === 'api' ? '#166534' : '#92400e',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        fontSize: '10px',
                        fontWeight: 'bold',
                        fontFamily: 'monospace',
                      }}>
                        {entry.summary.dataSource === 'api' ? '🎯 API' : '🔍 DOM'}
                      </span>
                      <span style={{
                        fontWeight: 'bold',
                        fontSize: '16px',
                        color: '#111827',
                      }}>
                        {entry.keyword}
                      </span>
                    </div>

                    <div style={{ display: 'flex', gap: '16px', fontSize: '13px', color: '#6b7280' }}>
                      <span>📦 {entry.summary.totalItems} produk</span>
                      <span>💰 {formatCurrency(entry.summary.totalRevenue)}</span>
                      <span>🛒 {formatNumber(entry.summary.totalSales)} terjual</span>
                    </div>

                    <div style={{ fontSize: '12px', color: '#9ca3af', marginTop: '4px' }}>
                      🕒 {formatDate(entry.timestamp)}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleExportEntry(entry);
                      }}
                      style={{
                        padding: '6px 12px',
                        background: '#3b82f6',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontSize: '12px',
                        fontWeight: 'bold',
                      }}
                      title="Export CSV"
                    >
                      📥 Export
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(entry.id);
                      }}
                      style={{
                        padding: '6px 12px',
                        background: '#ef4444',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontSize: '12px',
                        fontWeight: 'bold',
                      }}
                      title="Hapus"
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  );
};

// ============================================
// 🎯 MAIN WIDGET COMPONENT
// ============================================

const SearchPageWidget = () => {
  const [products, setProducts] = useState<ProductData[]>([]);
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [historyDetailProducts, setHistoryDetailProducts] = useState<ProductData[]>([]);
  const [showHistoryDetail, setShowHistoryDetail] = useState(false);
  const [saved, setSaved] = useState(false);
  const [keyword, setKeyword] = useState('');
  const isInitializedRef = useRef(false);

  // Extract keyword or category from URL
  useEffect(() => {
    const url = window.location.href;
    const pathname = window.location.pathname;

    let pageType = 'unknown';
    let pageKeyword = '';

    // Check apakah halaman search
    if (pathname.includes('/search')) {
      pageType = 'search';
      const urlParams = new URLSearchParams(window.location.search);
      pageKeyword = urlParams.get('keyword') || '';
    }
    // Check apakah halaman kategori
    else if (pathname.includes('-cat.') || pathname.includes('all_categories')) {
      pageType = 'category';

      // Coba ambil nama kategori dari URL path
      const pathMatch = pathname.match(/^\/([^-]+)-cat\./);
      if (pathMatch) {
        pageKeyword = pathMatch[1].replace(/-/g, ' ');
      } else if (pathname.includes('all_categories')) {
        pageKeyword = 'All Categories';
      } else {
        pageKeyword = pathname.split('/')[1]?.replace(/-/g, ' ') || 'Category';
      }
    }

    setKeyword(pageKeyword);
    console.log('[ShopeeMax] 🔍 Page type:', pageType);
    console.log('[ShopeeMax] 🔍 Keyword/Category:', pageKeyword);
  }, []);

  // Scrape products on mount
  useEffect(() => {
    if (isInitializedRef.current) return;
    isInitializedRef.current = true;

    const scrapeData = async () => {
      // Use DOM only approach
      const { products: scrapedProducts, source } = scrapeProductsHybrid();
      console.log(`[ShopeeMax] 📊 Data source: ${source.toUpperCase()}`);

      // 🎯 BARU: Fetch detail produk untuk mendapatkan review count & upload date
      // Lakukan setelah DOM scraping selesai
      if (scrapedProducts.length > 0) {
        console.log(`[ShopeeMax] 🌐 Fetching product details for ${scrapedProducts.length} products...`);

        // Fetch detail untuk maksimal 15 produk (untuk performa)
        await fetchMultipleProductDetails(scrapedProducts, 15);

        // Re-scrape dengan data detail yang baru
        const { products: updatedProducts } = scrapeProductsHybrid();

        setProducts(updatedProducts);
        setSummary(calculateSummary(updatedProducts, source));

        console.log(`[ShopeeMax] ✅ Product details loaded. Total with detail: ${capturedProductDetails.size}`);
      } else {
        setProducts(scrapedProducts);
        setSummary(calculateSummary(scrapedProducts, source));
      }
    };

    // Watch for DOM changes (debounced)
    let timeoutId: NodeJS.Timeout;
    const observer = new MutationObserver(() => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        console.log('[ShopeeMax] 👁️ DOM changed, rescraping...');
        scrapeData();
      }, 500);
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    // Tunggu DOM siap (lebih lama untuk pastikan produk ter-load)
    const initialTimeout = setTimeout(() => {
      console.log('[ShopeeMax] ⏰ Initial DOM scrape after delay...');
      scrapeData();
    }, 4000); // Tunggu 4 detik untuk DOM load

    return () => {
      clearTimeout(initialTimeout);
      clearTimeout(timeoutId);
      observer.disconnect();
    };
  }, []);

  // Inject widget - render setiap kali data berubah
  useEffect(() => {
    // Skip jika belum ada summary
    if (!summary) {
      console.log('[ShopeeMax] ⏳ Waiting for summary data...');
      return;
    }

    console.log('[ShopeeMax] 🎨 Rendering widget with summary:', {
      totalItems: summary.totalItems,
      productsCount: products.length,
      keyword
    });

    // Cari atau buat container
    let container = document.getElementById('shopeemax-search-widget');

    if (!container && !widgetInjected) {
      console.log('[ShopeeMax] 📦 Creating widget container...');

      // Coba beberapa lokasi untuk inject widget
      const injectionPoints = [
        // 1. Setelah ad sections
        () => {
          const adSections = document.querySelectorAll('.KcjGIQ, [data-sqe="ad"], .Toj_vi');
          if (adSections.length > 0) {
            const lastAdSection = adSections[adSections.length - 1];
            const parent = lastAdSection.parentElement;
            if (parent) {
              const widgetContainer = document.createElement('div');
              widgetContainer.id = 'shopeemax-search-widget';
              widgetContainer.style.cssText = 'position: relative; z-index: 9999; margin: 16px 0;';
              if (parent.nextSibling) {
                parent.parentNode?.insertBefore(widgetContainer, parent.nextSibling);
              } else {
                parent.parentNode?.appendChild(widgetContainer);
              }
              return widgetContainer;
            }
          }
          return null;
        },
        // 2. Di awal container produk
        () => {
          const productContainer = document.querySelector('.shopee-search-item-result__item')?.parentElement;
          if (productContainer) {
            const widgetContainer = document.createElement('div');
            widgetContainer.id = 'shopeemax-search-widget';
            widgetContainer.style.cssText = 'position: relative; z-index: 9999; margin: 16px 0;';
            productContainer.insertBefore(widgetContainer, productContainer.firstChild);
            return widgetContainer;
          }
          return null;
        },
        // 3. Di body (fallback)
        () => {
          const widgetContainer = document.createElement('div');
          widgetContainer.id = 'shopeemax-search-widget';
          widgetContainer.style.cssText = 'position: fixed; top: 80px; right: 20px; z-index: 99999;';
          document.body.appendChild(widgetContainer);
          return widgetContainer;
        },
      ];

      for (const getContainer of injectionPoints) {
        try {
          container = getContainer();
          if (container) {
            console.log('[ShopeeMax] ✅ Container created successfully');
            break;
          }
        } catch (e) {
          console.error('[ShopeeMax] ❌ Injection failed:', e);
        }
      }

      if (container) {
        widgetRoot = createRoot(container);
        widgetInjected = true;
      }
    }

    // Render widget dengan data terbaru
    if (widgetRoot && container) {
      widgetRoot.render(
        <SummaryCard
          summary={summary}
          onShowDetail={() => setShowModal(true)}
          onSaveData={() => {
            const success = saveToStorage(keyword, products, summary);
            if (success) setSaved(true);
          }}
          onExportCSV={() => exportToCSV(products, keyword)}
          onViewHistory={() => setShowHistory(true)}
          saved={saved}
          productsCount={products.length}
          keyword={keyword}
        />
      );

      console.log('[ShopeeMax] ✅ Widget rendered successfully!');
    }
  }, [summary, saved, keyword, products]);

  // Update widget content saat data berubah (tanpa re-inject)
  useEffect(() => {
    if (widgetRoot && summary && widgetInjected) {
      widgetRoot.render(
        <SummaryCard
          summary={summary}
          onShowDetail={() => setShowModal(true)}
          onSaveData={() => {
            const success = saveToStorage(keyword, products, summary);
            if (success) setSaved(true);
          }}
          onExportCSV={() => exportToCSV(products, keyword)}
          onViewHistory={() => setShowHistory(true)}
          saved={saved}
          productsCount={products.length}
          keyword={keyword}
        />
      );
    }
  }, [summary, products, saved, keyword]);

  // Render modals separately
  if (showModal) {
    const modalRoot = document.getElementById('shopeemax-modal-root');

    if (!modalRoot) {
      const rootDiv = document.createElement('div');
      rootDiv.id = 'shopeemax-modal-root';
      document.body.appendChild(rootDiv);

      const root = createRoot(rootDiv);
      root.render(
        <ProductDetailModal
          products={products}
          onClose={() => {
            root.unmount();
            rootDiv.remove();
            setShowModal(false);
          }}
        />
      );
    }
  }

  // Render History Viewer
  if (showHistory) {
    const historyRoot = document.getElementById('shopeemax-history-root');

    if (!historyRoot) {
      const rootDiv = document.createElement('div');
      rootDiv.id = 'shopeemax-history-root';
      document.body.appendChild(rootDiv);

      const root = createRoot(rootDiv);
      root.render(
        <HistoryViewer
          onClose={() => {
            root.unmount();
            rootDiv.remove();
            setShowHistory(false);
          }}
        />
      );
    }
  }

  // Render History Detail Modal (ProductDetailModal terpisah)
  if (showHistoryDetail) {
    const modalRoot = document.getElementById('shopeemax-history-detail-root');

    if (!modalRoot) {
      const rootDiv = document.createElement('div');
      rootDiv.id = 'shopeemax-history-detail-root';
      document.body.appendChild(rootDiv);

      const root = createRoot(rootDiv);
      root.render(
        <ProductDetailModal
          products={historyDetailProducts}
          onClose={() => {
            root.unmount();
            rootDiv.remove();
            setShowHistoryDetail(false);
            setHistoryDetailProducts([]);
          }}
        />
      );
    }
  }

  return null;
};

export default SearchPageWidget;
