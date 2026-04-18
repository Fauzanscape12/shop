import type { PlasmoBackgroundConfig } from "plasmo"

export const config: PlasmoBackgroundConfig = {
  persist: {
    schemas: [
      {
        name: "shopeemax-storage",
        version: "1.0",
        properties: {
          apiKey: { type: "string", default: "" },
          apiEndpoint: { type: "string", default: "http://localhost:8000" },
          backendUrl: { type: "string", default: "http://localhost:8000" },
          trackedProducts: { type: "array", items: { type: "object" } }
        }
      }
    ]
  }
}

// ── Interceptor (injected into MAIN world) ─────────────────────

function shopeeMaxInterceptor() {
  if ((window as any).__shopeemaxInterceptorInstalled) return;
  // Don't intercept verify/captcha pages — breaks captcha rendering
  if (location.pathname.includes('/verify/')) return;
  (window as any).__shopeemaxInterceptorInstalled = true;
  (window as any).shopeemaxCapturedProducts = [];
  (window as any).shopeemaxPDPCache = (window as any).shopeemaxPDPCache || {};

  // ── Anti-fraud webpack hook constants ──
  const SECURITY_SDK_STRING = 'initSecuritySdk:()';
  const WEBPACK_CHUNK_ID = 88888;
  let _webpackFetchInFlight = false;

  let lastUrl = location.href;
  let _navEpoch = 0;

  function postMsg(type: string, payload: any) {
    payload.source = 'shopemax-interceptor';
    payload.type = type;
    window.postMessage(payload, '*');
  }

  function onUrlChange() {
    const newUrl = location.href;
    if (newUrl === lastUrl) return;
    lastUrl = newUrl;
    _navEpoch++;
    _freshNav = true;
    (window as any).shopeemaxCapturedProducts = [];
    (window as any).shopeemaxPDPVariantData = null;
    postMsg('shopemax-url-changed', { url: newUrl });
    const epoch = _navEpoch;
    // Longer delay — give Shopee's natural API response time to arrive first
    // fetchCurrentPage() is only a fallback and may return differently sorted data
    setTimeout(() => {
      if (_navEpoch === epoch) fetchCurrentPage();
    }, 2500);
  }

  const origPush = history.pushState;
  history.pushState = function(...a: any[]) { const r = origPush.apply(this, a as any); onUrlChange(); return r; };
  const origReplace = history.replaceState;
  history.replaceState = function(...a: any[]) { const r = origReplace.apply(this, a as any); onUrlChange(); return r; };
  window.addEventListener('popstate', onUrlChange);

  // URL polling — backup detection for filter changes that bypass pushState/replaceState
  setInterval(() => {
    if (location.href !== lastUrl) onUrlChange();
  }, 500);

  const searchPatterns = ['api/v4/search','api/v4/recommend','api/v4/pages','api/v4/category'];
  const detailPatterns = ['api/v4/pdp/get_pc','api/v4/item/get','api/v2/item/get'];
  function isSearchAPI(url: string) { return searchPatterns.some(p => url.includes(p)); }
  function isDetailAPI(url: string) { return detailPatterns.some(p => url.includes(p)); }
  function isSearchPage() {
    const p = location.pathname;
    return p.includes('/search') || p.includes('-cat.') || p.includes('/cat.') || p.includes('all_categories');
  }
  function isPDPPage() {
    const p = location.pathname;
    return /\-i\.\d+\.\d+/.test(p) || /^\/product\/\d+\/\d+/.test(p);
  }
  function extractPDPIds(): { shopid: string; itemid: string } | null {
    const p = location.pathname;
    const m1 = p.match(/-i\.(\d+)\.(\d+)/);
    if (m1) return { shopid: m1[1], itemid: m1[2] };
    const m2 = p.match(/^\/product\/(\d+)\/(\d+)/);
    if (m2) return { shopid: m2[1], itemid: m2[2] };
    return null;
  }

  // ── Webpack hook functions ──

  function scanWebpackChunks(): { depChunkIds: number[]; securityModuleId: string | null } | null {
    const chunks = (window as any).webpackChunkshopee_pc;
    if (!Array.isArray(chunks) || chunks.length === 0) return null;
    const depChunkIds = new Set<number>();
    let securityModuleId: string | null = null;
    for (const chunk of chunks) {
      if (!Array.isArray(chunk)) continue;
      for (const part of chunk) {
        if (Array.isArray(part)) {
          for (const id of part) {
            if (typeof id === 'number') depChunkIds.add(id);
          }
        } else if (typeof part === 'object' && part !== null) {
          for (const modId of Object.keys(part)) {
            if (typeof part[modId] === 'function') {
              try {
                const src = part[modId].toString();
                if (src.indexOf(SECURITY_SDK_STRING) !== -1) {
                  securityModuleId = modId;
                }
              } catch (_) {}
            }
          }
        }
      }
    }
    if (!securityModuleId) return null;
    return { depChunkIds: Array.from(depChunkIds), securityModuleId };
  }

  function installWebpackHook(depChunkIds: number[], securityModuleId: string) {
    const chunks = (window as any).webpackChunkshopee_pc;
    if (!Array.isArray(chunks)) return;
    try {
      let wpRequire: any = null;

      // Minimal chunk — capture __webpack_require__ from runtime function
      // Use unique chunk ID to avoid installedChunks collision on retry
      chunks.push([
        [WEBPACK_CHUNK_ID],
        {},
        function(__webpack_require__: any) { wpRequire = __webpack_require__; }
      ]);

      if (!wpRequire) {
        console.warn('[ShopeeMax] Could not capture __webpack_require__');
        return;
      }

      // Lazy-resolve: by the time __shopeemaxFetch is called (500ms+ later),
      // Shopee's own code will have required the security module → it's in cache
      let httpModule: any = null;
      function getHttpModule() {
        if (httpModule) return httpModule;
        let candidate: any = null;
        // Try module cache first (already initialized by Shopee)
        try {
          const cache = wpRequire.c;
          if (cache && cache[securityModuleId] && cache[securityModuleId].exports) {
            candidate = cache[securityModuleId].exports;
          }
        } catch (_) {}
        // Fallback: direct require
        if (!candidate) {
          try { candidate = wpRequire(securityModuleId); } catch (_) {}
        }
        if (!candidate) return null;
        // Validate: module (or .default) must have .get/.post
        const mod = candidate.default || candidate;
        if (typeof mod.get === 'function' || typeof mod.post === 'function') {
          httpModule = candidate;
          console.log('[ShopeeMax] Resolved httpModule, methods:', Object.keys(mod).filter(k => typeof mod[k] === 'function').join(','));
          return httpModule;
        }
        // Not the HTTP module — scan cache for module with get/post
        try {
          const cache = wpRequire.c;
          for (const id of Object.keys(cache)) {
            const exp = cache[id]?.exports;
            if (!exp) continue;
            const m = exp.default || exp;
            if (typeof m.get === 'function' && typeof m.post === 'function' && typeof m.request === 'function') {
              httpModule = exp;
              console.log('[ShopeeMax] Found HTTP module via cache scan, id:', id);
              return httpModule;
            }
          }
        } catch (_) {}
        console.warn('[ShopeeMax] No valid HTTP module found');
        return null;
      }

      (window as any).__shopeemaxFetch = function(method: string, url: string, body?: any, headers?: Record<string, string>) {
        const mod = getHttpModule();
        if (!mod) return Promise.reject(new Error('HTTP module not available'));
        const httpMod = mod.default || mod;
        if (method.toLowerCase() === 'post') {
          return httpMod.post(url, body, headers ? { headers } : undefined);
        }
        return httpMod.get(url, headers ? { headers } : undefined);
      };
      console.log('[ShopeeMax] Webpack hook ready');
    } catch (e) {
      console.warn('[ShopeeMax] Webpack hook error:', e);
    }
  }

  // Extract the deepest (leaf) category ID from URL path
  // Shopee URLs: /Name-cat.L1ID or /Name-cat.L1ID.L2ID or /Name-cat.L1ID.L2ID.L3ID
  function extractCatId(): string | null {
    const m = location.pathname.match(/-cat\.([\d.]+)/);
    if (!m) return null;
    const ids = m[1].split('.');
    return ids[ids.length - 1]; // Always use the deepest/leaf category
  }

  // Validate that an intercepted API response belongs to the current page
  function isApiForCurrentPage(apiUrl: string): boolean {
    try {
      const u = new URL(apiUrl, location.origin);
      const p = u.searchParams;
      const currentPath = location.pathname;
      const currentParams = new URLSearchParams(location.search);

      // Search page: reject if keyword doesn't match
      if (currentPath.includes('/search')) {
        const pageKw = (currentParams.get('keyword') || '').toLowerCase();
        const apiKw = (p.get('keyword') || '').toLowerCase();
        if (pageKw && apiKw && pageKw !== apiKw) return false;
      }

      // Category page: reject if category ID doesn't match
      const leafCatId = extractCatId();
      if (leafCatId) {
        const apiCatId = p.get('match_id') || p.get('catid') || p.get('categoryid') || p.get('category_id');
        if (apiCatId && apiCatId !== leafCatId) return false;
      }
    } catch {}
    return true;
  }

  function buildSearchApiUrl(): string | null {
    const path = location.pathname;
    const params = new URLSearchParams(location.search);
    const newest = parseInt(params.get('newest') || '0', 10) || 0;
    const by = params.get('sortBy') || params.get('by') || 'relevancy';
    const order = params.get('order') || 'desc';

    const filterParams: string[] = [];
    for (const [k, v] of params.entries()) {
      if (['facet', 'locations', 'minPrice', 'maxPrice', 'ratingFilter', 'shippingFilter',
           'conditions', 'noCorrection', 'price_min', 'price_max'].includes(k)) {
        filterParams.push(`${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
      }
    }
    const extra = filterParams.length > 0 ? '&' + filterParams.join('&') : '';

    if (path.includes('/search')) {
      const keyword = params.get('keyword');
      if (!keyword) return null;
      return `/api/v4/search/search_items?by=${by}&keyword=${encodeURIComponent(keyword)}&limit=60&newest=${newest}&order=${order}&page_type=search&scenario=PAGE_GLOBAL_SEARCH&version=2${extra}`;
    }

    const catId = extractCatId();
    if (catId) {
      return `/api/v4/search/search_items?by=${by}&limit=60&match_id=${catId}&newest=${newest}&order=${order}&page_type=search&scenario=PAGE_CATEGORY&source=SRP&version=2${extra}`;
    }

    return null;
  }

  function fetchCurrentPage() {
    if (!(window as any).__shopeemaxFetch) return;
    if (!isSearchPage()) return;
    if (_webpackFetchInFlight) return;
    if ((window as any).shopeemaxCapturedProducts.length > 0) return;
    _webpackFetchInFlight = true;

    const catId = extractCatId();

    // Category pages: try recommend_v2 first (matches what Shopee actually displays)
    if (catId) {
      const rcmdUrl = `${location.origin}/api/v4/recommend/recommend?bundle=category_landing_page&cat_level=1&catid=${catId}&limit=60&offset=0`;
      try {
        const result = (window as any).__shopeemaxFetch('get', rcmdUrl);
        if (result && typeof result.then === 'function') {
          result.then((res: any) => {
            const d = (res && typeof res.json === 'function') ? null : (res?.data || res);
            if (d) {
              const items = extract(d.data || d);
              if (items.length > 0) {
                processSearch(rcmdUrl, d.data || d);
                return;
              }
            }
            // recommend failed — fallback to search_items
            fetchViaSearchApi();
          }).catch(() => fetchViaSearchApi())
            .finally(() => { _webpackFetchInFlight = false; });
          return;
        }
      } catch {}
    }

    fetchViaSearchApi();
  }

  function fetchViaSearchApi() {
    const apiUrl = buildSearchApiUrl();
    if (!apiUrl) { _webpackFetchInFlight = false; return; }
    const fullUrl = location.origin + apiUrl;
    try {
      const result = (window as any).__shopeemaxFetch('get', fullUrl);
      if (result && typeof result.then === 'function') {
        result.then((res: any) => {
          if (res && typeof res.json === 'function') {
            // Response object — interceptor already handles via fetch override
          } else if (res && typeof res === 'object') {
            processSearch(fullUrl, res.data || res);
          }
        }).catch((e: any) => {
          console.warn('[ShopeeMax] Fallback fetch failed:', e);
        }).finally(() => { _webpackFetchInFlight = false; });
      } else {
        _webpackFetchInFlight = false;
      }
    } catch (e) {
      console.warn('[ShopeeMax] Fallback fetch error:', e);
      _webpackFetchInFlight = false;
    }
  }

  let _pdpFetchInFlight = false;
  function fetchPDPData() {
    if (!(window as any).__shopeemaxFetch || !isPDPPage() || _pdpFetchInFlight) return;
    if ((window as any).shopeemaxPDPVariantData) return;
    const ids = extractPDPIds();
    if (!ids) return;
    _pdpFetchInFlight = true;
    const fullUrl = `${location.origin}/api/v4/pdp/get_pc?item_id=${ids.itemid}&shop_id=${ids.shopid}`;
    try {
      const result = (window as any).__shopeemaxFetch('get', fullUrl);
      if (result && typeof result.then === 'function') {
        result.then((res: any) => {
          if (res && typeof res.json === 'function') {
            res.json().then((d: any) => processPDPResponse(fullUrl, d)).catch(() => {});
          } else if (res && typeof res === 'object') {
            processPDPResponse(fullUrl, res.data || res);
          }
        }).catch(() => {}).finally(() => { _pdpFetchInFlight = false; });
      } else {
        _pdpFetchInFlight = false;
      }
    } catch (e) {
      _pdpFetchInFlight = false;
    }
  }

  function initWebpackHook() {
    const startTime = Date.now();
    const interval = setInterval(() => {
      if (Date.now() - startTime > 10000) {
        clearInterval(interval);
        console.warn('[ShopeeMax] Webpack hook timeout — falling back to stripped data');
        return;
      }
      const result = scanWebpackChunks();
      if (result) {
        clearInterval(interval);
        installWebpackHook(result.depChunkIds, result.securityModuleId!);
        // Re-fetch current page with anti-fraud headers after module is ready
        setTimeout(() => { fetchCurrentPage(); fetchPDPData(); }, 1500);
      }
    }, 300);
  }

  // Parse Shopee formatted count strings: "1,2rb" → 1200, "5jt" → 5000000, "500+" → 500
  function parseFormattedCount(s: string): number {
    if (!s || typeof s !== 'string') return 0;
    const clean = s.replace(/[+.,]/g, m => m === ',' || m === '.' ? '.' : '').trim().toLowerCase();
    const m = clean.match(/^([\d.]+)\s*(rb|ribu|k|jt|juta|m)?$/);
    if (!m) return parseInt(s.replace(/\D/g, ''), 10) || 0;
    const num = parseFloat(m[1]);
    const unit = m[2];
    if (unit === 'rb' || unit === 'ribu' || unit === 'k') return Math.round(num * 1000);
    if (unit === 'jt' || unit === 'juta' || unit === 'm') return Math.round(num * 1000000);
    return Math.round(num);
  }

  function mergeItem(item: any, sectionAd: boolean) {
    const basic = item.item_basic || {};
    const prod: any = {};
    for (const k of Object.keys(basic)) prod[k] = basic[k];
    for (const k of Object.keys(item)) {
      if (k === 'item_basic') continue;
      if (prod[k] === undefined || prod[k] === null || prod[k] === '') prod[k] = item[k];
    }
    if (item.adsid !== undefined) prod.adsid = item.adsid;
    if (item.campaignid !== undefined) prod.campaignid = item.campaignid;
    if (!prod.is_ad) {
      if (item.adsid != null && item.adsid !== '') prod.is_ad = true;
      else if (item.ads_id) prod.is_ad = true;
      else if (item.campaignid != null && item.campaignid !== '') prod.is_ad = true;
      else if (sectionAd) prod.is_ad = true;
      else if (item.display_ad_tag) prod.is_ad = true;
    }
    if (!prod.is_ad && typeof item.search_item_tracking === 'string') {
      try {
        const t = JSON.parse(item.search_item_tracking);
        if (t.is_ads) prod.is_ad = true;
      } catch (_) {}
    }

    // ── Normalize field name variants (recommend/category APIs use different names) ──

    // sold (monthly): monthly_sold, monthly_sold_count — explicitly monthly fields only
    if (!(prod.sold > 0)) {
      prod.sold = prod.monthly_sold || prod.monthly_sold_count || 0;
    }
    // historical_sold (total): historical_sold_count, total_sold, sold_count (ambiguous → treat as total)
    if (!(prod.historical_sold > 0)) {
      prod.historical_sold = prod.historical_sold_count || prod.total_sold || prod.sold_count || 0;
    }
    // stock: stock_count
    if (!(prod.stock > 0) && prod.stock_count > 0) {
      prod.stock = prod.stock_count;
    }
    // cmt_count: comment_count, review_count
    if (!(prod.cmt_count > 0)) {
      prod.cmt_count = prod.comment_count || prod.review_count || 0;
    }
    // rating: item_card_display_rating, rating_star (top-level)
    if ((!prod.item_rating || !(prod.item_rating.rating_star > 0)) && prod.rating_star > 0) {
      prod.item_rating = { rating_star: prod.rating_star, rating_count: prod.rating_count || [0] };
    }
    // itemid: item_id
    if (!prod.itemid && prod.item_id) prod.itemid = prod.item_id;
    // shopid: shop_id
    if (!prod.shopid && prod.shop_id) prod.shopid = prod.shop_id;

    // ── item_card_display_* fields (Shopee 2025+ / category pages) ──
    if (!(prod.historical_sold > 0) && prod.item_card_display_sold_count) {
      const dsc = prod.item_card_display_sold_count;
      if (typeof dsc === 'object' && dsc !== null) {
        if (dsc.historical_sold_count > 0) prod.historical_sold = dsc.historical_sold_count;
        if (dsc.monthly_sold_count > 0 && !(prod.sold > 0)) prod.sold = dsc.monthly_sold_count;
      } else if (typeof dsc === 'number' && dsc > 0) {
        prod.historical_sold = dsc;
      } else if (typeof dsc === 'string' && dsc.length > 0) {
        const parsed = parseFormattedCount(dsc);
        if (parsed > 0) prod.historical_sold = parsed;
      }
    }
    if ((!prod.item_rating || !(prod.item_rating.rating_star > 0)) && prod.item_card_display_rating != null) {
      const dr = parseFloat(String(prod.item_card_display_rating));
      if (dr > 0 && dr <= 5) {
        prod.item_rating = { rating_star: dr, rating_count: prod.item_rating?.rating_count || [0] };
      }
    }
    if (!(prod.cmt_count > 0) && prod.item_card_display_comment_count > 0) {
      prod.cmt_count = prod.item_card_display_comment_count;
    }

    // Formatted string fallbacks
    if (!(prod.sold > 0) && typeof prod.sold_count_formatted === 'string') {
      const parsed = parseFormattedCount(prod.sold_count_formatted);
      if (parsed > 0) prod.sold = parsed;
    }
    if (!(prod.historical_sold > 0) && typeof prod.historical_sold_count_formatted === 'string') {
      const parsed = parseFormattedCount(prod.historical_sold_count_formatted);
      if (parsed > 0) prod.historical_sold = parsed;
    }

    // Scan all fields for any sold-like numeric data
    if (!(prod.historical_sold > 0)) {
      for (const key of Object.keys(prod)) {
        const k = key.toLowerCase();
        if (!(k.includes('sold') || k.includes('sales'))) continue;
        const val = prod[key];
        if (typeof val === 'number' && val > 0) {
          if (k.includes('monthly') || k.includes('30d')) {
            if (!(prod.sold > 0)) prod.sold = val;
          } else {
            prod.historical_sold = val;
          }
          break;
        } else if (typeof val === 'string' && val.length > 0 && val !== '0') {
          const parsed = parseFormattedCount(val);
          if (parsed > 0) { prod.historical_sold = parsed; break; }
        }
      }
    }

    return prod;
  }

  // Deep-search any object tree for arrays of product-like objects
  function findProductArrays(obj: any, depth: number): any[] {
    if (depth > 6 || !obj || typeof obj !== 'object') return [];
    if (Array.isArray(obj)) {
      // Check if this array contains product-like objects
      if (obj.length > 0) {
        const first = obj[0];
        if (first && typeof first === 'object' &&
            (first.itemid || first.item_id || first.item_basic?.itemid || first.item_basic?.item_id)) {
          return obj;
        }
      }
      // Search deeper in array elements
      for (const el of obj) {
        const found = findProductArrays(el, depth + 1);
        if (found.length > 0) return found;
      }
      return [];
    }
    // Search object values
    for (const key of Object.keys(obj)) {
      const found = findProductArrays(obj[key], depth + 1);
      if (found.length > 0) return found;
    }
    return [];
  }

  function extract(data: any): any[] {
    if (!data) return [];
    const items: any[] = [];

    // ── Known response structures ──

    if (data.sections && Array.isArray(data.sections)) {
      for (const sec of data.sections) {
        const isAd = !!(sec.type === 'ads' || sec.is_ad || sec.label === 'ads' || sec.t_id === 'ads');
        // Handle: sec.data.item, sec.data.items, sec.data.itemList
        const secItems = sec.data?.item || sec.data?.items || sec.data?.itemList;
        if (Array.isArray(secItems)) {
          for (const it of secItems) items.push(mergeItem(it, isAd));
        }
      }
    }
    if (data.items && Array.isArray(data.items)) {
      for (const it of data.items) items.push(mergeItem(it, false));
    }
    if (data.item && Array.isArray(data.item)) {
      for (const it of data.item) items.push(mergeItem(it, false));
    }
    // recommend_v2 / category landing specific
    if (data.top_products && Array.isArray(data.top_products)) {
      for (const it of data.top_products) items.push(mergeItem(it, false));
    }
    if (Array.isArray(data)) {
      for (const it of data) items.push(mergeItem(it, false));
    }

    // ── Fallback: deep-search for product arrays in any structure ──
    if (items.length === 0) {
      const found = findProductArrays(data, 0);
      for (const it of found) items.push(mergeItem(it, false));
    }

    return items.filter(it => it.itemid);
  }

  function enrichFromPDPCache() {
    const cache = (window as any).shopeemaxPDPCache;
    const products = (window as any).shopeemaxCapturedProducts;
    if (!cache || !products) return false;
    let changed = false;
    for (const p of products) {
      const cached = cache[String(p.itemid)];
      if (!cached) continue;
      if (cached.historical_sold > 0 && !(p.historical_sold > 0)) { p.historical_sold = cached.historical_sold; changed = true; }
      if (cached.sold > 0 && !(p.sold > 0)) { p.sold = cached.sold; changed = true; }
      if (cached.stock > 0 && !(p.stock > 0)) { p.stock = cached.stock; changed = true; }
      if (cached.cmt_count > 0 && !(p.cmt_count > 0)) { p.cmt_count = cached.cmt_count; changed = true; }
      if (cached.ctime > 0 && !(p.ctime > 0)) { p.ctime = cached.ctime; changed = true; }
      if (cached.item_rating?.rating_star > 0 && !(p.item_rating?.rating_star > 0)) { p.item_rating = cached.item_rating; changed = true; }
      if (cached.shop_location && (!p.shop_location || p.shop_location === '')) { p.shop_location = cached.shop_location; changed = true; }
      if (cached.is_official_shop && !p.is_official_shop) { p.is_official_shop = true; changed = true; }
      if (cached.is_preferred_plus_seller && !p.is_preferred_plus_seller) { p.is_preferred_plus_seller = true; changed = true; }
      if (cached.shopee_verified && !p.shopee_verified) { p.shopee_verified = true; changed = true; }
    }
    return changed;
  }

  let _freshNav = true; // After URL change, first data batch replaces (not appends)

  function store(products: any[]) {
    const filtered = products.filter(p => p?.itemid);
    if (filtered.length === 0) return;

    if (_freshNav) {
      // First data after navigation — replace to avoid mixing with stale data
      (window as any).shopeemaxCapturedProducts = filtered;
      _freshNav = false;
    } else {
      // Subsequent data (pagination, lazy load) — append with dedup
      let n = 0;
      for (const p of filtered) {
        if (!(window as any).shopeemaxCapturedProducts.some((x: any) => x.itemid === p.itemid)) {
          (window as any).shopeemaxCapturedProducts.push(p);
          n++;
        }
      }
      if (n === 0) return;
    }

    enrichFromPDPCache();
    const all = (window as any).shopeemaxCapturedProducts;
    try {
      postMsg('shopemax-data-ready', {
        products: JSON.parse(JSON.stringify(all)),
        count: all.length, newCount: filtered.length
      });
    } catch (e) {}
  }

  function processPDPResponse(url: string, data: any) {
    const root = data?.data || data;
    const item = root?.item || data?.item;
    if (!item) return;
    const itemId = item.itemid || item.item_id;
    const shopId = item.shopid || item.shop_id;
    if (!itemId) return;

    // Shop info: PDP API uses "shop_detailed", item/get uses "shop_info"
    const shopInfo = root?.shop_detailed || root?.shop_info || item?.shop_info || {};

    const key = String(itemId);
    (window as any).shopeemaxPDPCache[key] = {
      historical_sold: item.historical_sold || 0,
      sold: item.sold || 0,
      stock: item.stock || 0,
      cmt_count: item.cmt_count || 0,
      ctime: item.ctime || 0,
      item_rating: item.item_rating || null,
      shop_location: item.shop_location || shopInfo.shop_location || '',
      is_official_shop: !!item.is_official_shop || !!item.show_official_shop_label || !!shopInfo.is_official_shop,
      is_preferred_plus_seller: !!item.is_preferred_plus_seller || !!shopInfo.is_preferred_plus_seller,
      shopee_verified: !!item.shopee_verified || !!item.show_shopee_verified_label,
    };

    if ((window as any).shopeemaxCapturedProducts.length > 0) {
      if (enrichFromPDPCache()) {
        postMsg('shopemax-data-ready', {
          products: JSON.parse(JSON.stringify((window as any).shopeemaxCapturedProducts)),
          count: (window as any).shopeemaxCapturedProducts.length, newCount: 0, enriched: true
        });
      }
    }

    // Helper: unwrap value that could be number, object {value:n}, or null
    const num = (v: any): number => {
      if (v == null) return 0;
      if (typeof v === 'number') return v;
      if (typeof v === 'object') return v.value ?? v.stock ?? v.sold ?? 0;
      return Number(v) || 0;
    };

    // Build category breadcrumb from fe_categories
    const cats = item.fe_categories || item.categories || [];
    const categoryPath = cats.map((c: any) => c.display_name).join(' > ');

    // Store & post variant data to PDP widget
    const models = item.models || [];
    if (models.length > 0) {
      // PDP API (pdp/get_pc) returns sold=null per model; check if we need item/get
      const needsItemGet = models[0].sold == null;

      const pdpVariantData = {
        itemid: itemId,
        shopid: shopId,
        name: item.name || item.title || root?.product_meta?.title || '',
        price_min: num(item.price_min),
        price_max: num(item.price_max),
        historical_sold: num(item.historical_sold),
        sold: num(item.sold),
        stock: num(item.stock) || num(item.normal_stock),
        cmt_count: num(item.cmt_count),
        item_rating: item.item_rating || null,
        shop_location: item.shop_location || shopInfo.shop_location || '',
        shop_name: item.shop_name || shopInfo.name || shopInfo.shop_name || '',
        is_official_shop: !!item.is_official_shop || !!item.show_official_shop_label || !!shopInfo.is_official_shop,
        category: categoryPath,
        ctime: num(item.ctime),
        liked_count: num(item.liked_count),
        tier_variations: item.tier_variations || [],
        models: models.map((m: any) => ({
          modelid: m.modelid || m.model_id || 0,
          name: m.name || '',
          price: num(m.price),
          stock: num(m.stock) || num(m.normal_stock),
          sold: num(m.sold),
          promotionid: m.promotionid || m.promotion_id || 0,
          price_before_discount: num(m.price_before_discount),
        })),
      };
      // Persist on window so late-loading content scripts can read it
      (window as any).shopeemaxPDPVariantData = pdpVariantData;
      postMsg('shopemax-pdp-data-ready', pdpVariantData);

      // If model sold is null (pdp/get_pc), fetch item/get for per-variant sold data
      if (needsItemGet && (window as any).__shopeemaxFetch) {
        const itemGetUrl = `${location.origin}/api/v4/item/get?itemid=${itemId}&shopid=${shopId}`;
        try {
          const r = (window as any).__shopeemaxFetch('get', itemGetUrl);
          if (r && typeof r.then === 'function') {
            r.then((res: any) => {
              const parse = (d: any) => {
                const it = d?.data || d?.item || d;
                const mdls = it?.models;
                if (!mdls || mdls.length === 0) return;
                // Merge sold/stock from item/get into existing variant data
                const cur = (window as any).shopeemaxPDPVariantData;
                if (!cur || cur.itemid !== itemId) return;
                const soldMap: Record<number, {sold: number, stock: number}> = {};
                mdls.forEach((m: any) => {
                  const mid = m.modelid || m.model_id || 0;
                  soldMap[mid] = { sold: m.sold || 0, stock: m.stock || 0 };
                });
                let changed = false;
                cur.models.forEach((m: any) => {
                  const s = soldMap[m.modelid];
                  if (s) {
                    if (s.sold > 0 && m.sold === 0) { m.sold = s.sold; changed = true; }
                    if (s.stock > 0 && m.stock === 0) { m.stock = s.stock; changed = true; }
                  }
                });
                // Also update item-level sold
                if (it.historical_sold > 0 && cur.historical_sold === 0) cur.historical_sold = it.historical_sold;
                if (it.sold > 0 && cur.sold === 0) cur.sold = it.sold;
                if (it.stock > 0 && cur.stock === 0) cur.stock = it.stock;
                if (changed || cur.historical_sold > 0) {
                  console.log('[ShopeeMax] PDP enriched with item/get sold data');
                  (window as any).shopeemaxPDPVariantData = cur;
                  postMsg('shopemax-pdp-data-ready', cur);
                }
              };
              if (res && typeof res.json === 'function') {
                res.json().then(parse).catch(() => {});
              } else if (res && typeof res === 'object') {
                parse(res.data || res);
              }
            }).catch(() => {});
          }
        } catch (_) {}
      }
    }
  }

  function processSearch(url: string, data: any) {
    if (!data || !isSearchPage()) return;
    if (!isApiForCurrentPage(url)) return;
    const items = extract(data.data || data);
    if (items.length > 0) store(items);
  }

  const origFetch = window.fetch;
  window.fetch = function(...args: any[]) {
    const url = args[0];
    return (origFetch as any).apply(this, args).then((res: Response) => {
      if (typeof url === 'string') {
        if (isSearchAPI(url)) {
          res.clone().json().then((d: any) => processSearch(url, d)).catch(() => {});
        }
        if (isDetailAPI(url)) {
          res.clone().json().then((d: any) => processPDPResponse(url, d)).catch(() => {});
        }
      }
      return res;
    });
  };

  const origOpen = XMLHttpRequest.prototype.open;
  const origSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function(m: string, u: string | URL) {
    (this as any)._smUrl = u.toString();
    return origOpen.apply(this, arguments as any);
  };
  XMLHttpRequest.prototype.send = function() {
    const xhr = this;
    xhr.addEventListener('load', () => {
      const xhrUrl = (xhr as any)._smUrl;
      if (xhrUrl) {
        if (isSearchAPI(xhrUrl)) {
          try { processSearch(xhrUrl, JSON.parse(xhr.responseText)); } catch (_) {}
        }
        if (isDetailAPI(xhrUrl)) {
          try { processPDPResponse(xhrUrl, JSON.parse(xhr.responseText)); } catch (_) {}
        }
      }
    });
    return origSend.apply(this, arguments as any);
  };

  // ── Enrichment via item API (MAIN world, fallback for remaining items) ──
  let _enrichInFlight = false;

  async function fetchOneItem(it: {itemid: number, shopid: number}): Promise<{id: string, data: any} | null> {
    try {
      const url = `${location.origin}/api/v4/item/get?itemid=${it.itemid}&shopid=${it.shopid}`;
      const res = await (window as any).__shopeemaxFetch('get', url);
      const d = res?.data || res;
      const item = d?.data || d?.item || d;
      if (!item || (item.historical_sold == null && item.sold == null)) return null;
      const ir = item.item_rating || {};
      const rc = ir.rating_count || [0];
      const data = {
        sold: item.sold || 0,
        historical_sold: item.historical_sold || 0,
        rating: Math.round((ir.rating_star || 0) * 10) / 10,
        stock: item.stock || 0,
        review_count: rc[0] || item.cmt_count || 0,
        shop_location: item.shop_location || '',
        is_official_shop: !!item.is_official_shop || !!item.show_official_shop_label,
        is_preferred_plus_seller: !!item.is_preferred_plus_seller,
        shopee_verified: !!item.shopee_verified || !!item.show_shopee_verified_label,
      };
      (window as any).shopeemaxPDPCache[String(it.itemid)] = {
        ...data, cmt_count: item.cmt_count || 0, ctime: item.ctime || 0,
        item_rating: item.item_rating || null,
      };
      return { id: String(it.itemid), data };
    } catch { return null; }
  }

  async function enrichItemsViaWebpack(items: Array<{itemid: number, shopid: number}>) {
    if (_enrichInFlight || !(window as any).__shopeemaxFetch) return;
    if (location.pathname.includes('/verify/')) return;
    _enrichInFlight = true;

    const needsEnrich = items.filter(it => {
      const c = (window as any).shopeemaxPDPCache[String(it.itemid)];
      return !c || !(c.historical_sold > 0);
    });
    if (needsEnrich.length === 0) { _enrichInFlight = false; return; }

    const WORKERS = 2;
    const DELAY_MIN = 2000;
    const DELAY_MAX = 4000;
    const FAIL_LIMIT = 3;

    console.log(`[ShopeeMax] Enriching ${needsEnrich.length} items via item/get (${WORKERS} workers)`);

    const results: Record<string, any> = {};
    let stopped = false;
    let fetched = 0;

    // Split items across workers (interleaved for fairness)
    const queues: Array<Array<{itemid: number, shopid: number}>> = Array.from({length: WORKERS}, () => []);
    needsEnrich.forEach((item, i) => queues[i % WORKERS].push(item));

    const flushResults = () => {
      if (Object.keys(results).length > 0) {
        enrichFromPDPCache();
        postMsg('shopemax-enrich-response', { results: { ...results } });
      }
    };

    const worker = async (queue: Array<{itemid: number, shopid: number}>, workerId: number) => {
      let consecutive403 = 0;
      // Stagger workers so they don't fire simultaneously
      if (workerId > 0) await new Promise(r => setTimeout(r, 1500 * workerId));

      for (let i = 0; i < queue.length; i++) {
        if (stopped || location.pathname.includes('/verify/')) {
          if (!stopped) console.log('[ShopeeMax] Verify page detected, stopping');
          stopped = true;
          break;
        }
        if (consecutive403 >= FAIL_LIMIT) {
          console.log(`[ShopeeMax] Worker ${workerId} rate limited after ${i} items`);
          stopped = true;
          break;
        }

        const r = await fetchOneItem(queue[i]);
        if (r) {
          results[r.id] = r.data;
          consecutive403 = 0;
        } else {
          consecutive403++;
        }
        fetched++;

        if (fetched % 5 === 0) flushResults();

        if (i < queue.length - 1) {
          await new Promise(r => setTimeout(r, DELAY_MIN + Math.random() * (DELAY_MAX - DELAY_MIN)));
        }
      }
    };

    await Promise.all(queues.map((q, i) => worker(q, i)));

    console.log(`[ShopeeMax] Done: ${Object.keys(results).length}/${needsEnrich.length}`);
    _enrichInFlight = false;
    flushResults();
  }

  // ── Competitor search (for PDP Kompetitor tab) ──
  async function fetchCompetitors(keyword: string, excludeShopid?: number) {
    if (!(window as any).__shopeemaxFetch) {
      postMsg('shopemax-competitor-data', { error: 'Fetch module not available', products: [] });
      return;
    }
    try {
      const searchKeyword = keyword.split(/\s+/).slice(0, 5).join(' ');
      const searchUrl = `${location.origin}/api/v4/search/search_items?by=relevancy&keyword=${encodeURIComponent(searchKeyword)}&limit=30&newest=0&order=desc&page_type=search&scenario=PAGE_GLOBAL_SEARCH&version=2`;
      console.log('[ShopeeMax] Competitor search:', searchKeyword);
      const fetchPromise = (window as any).__shopeemaxFetch('get', searchUrl);
      const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 10000));
      const rawRes = await Promise.race([fetchPromise, timeoutPromise]) as any;
      // Handle both Response object and plain JSON (same as fetchViaSearchApi/fetchPDPData)
      let parsed: any;
      if (rawRes && typeof rawRes.json === 'function') {
        parsed = await rawRes.json();
      } else if (rawRes && typeof rawRes === 'object') {
        parsed = rawRes.data || rawRes;
      }
      if (!parsed) {
        postMsg('shopemax-competitor-data', { error: 'Response kosong', products: [] });
        return;
      }
      const rawItems = extract(parsed.data || parsed);
      const products = rawItems
        .filter((p: any) => p.itemid && (!excludeShopid || p.shopid !== excludeShopid))
        .slice(0, 20)
        .map((p: any) => ({
          itemid: p.itemid,
          shopid: p.shopid,
          name: p.name || '',
          price: p.price || 0,
          historical_sold: p.historical_sold || 0,
          sold: p.sold || 0,
          shop_name: p.shop_name || '',
          image: p.image || '',
          item_rating: p.item_rating || null,
        }));
      console.log(`[ShopeeMax] Competitor results: ${products.length} for "${searchKeyword}"`);
      postMsg('shopemax-competitor-data', { products });
    } catch (e) {
      console.warn('[ShopeeMax] Competitor fetch error:', e);
      postMsg('shopemax-competitor-data', { error: 'Gagal memuat data kompetitor', products: [] });
    }
  }

  // Respond to data requests from late-loading content scripts (ISOLATED world)
  window.addEventListener('message', (event) => {
    if (event.data?.type === 'shopemax-pdp-data-request') {
      if ((window as any).shopeemaxPDPVariantData) {
        postMsg('shopemax-pdp-data-ready', (window as any).shopeemaxPDPVariantData);
      } else {
        fetchPDPData();
      }
    }
    if (event.data?.type === 'shopemax-enrich-request' && event.data.items) {
      enrichItemsViaWebpack(event.data.items);
    }
    if (event.data?.type === 'shopemax-competitor-request' && event.data.keyword) {
      fetchCompetitors(event.data.keyword, event.data.excludeShopid);
    }
  });

  initWebpackHook();
  console.log('[ShopeeMax] Interceptor installed');
}

// ── Backend Enrichment ─────────────────────────────────────────

async function getBackendUrl(): Promise<string> {
  const result = await chrome.storage.local.get(['backendUrl', 'apiEndpoint'])
  return result.backendUrl || result.apiEndpoint || "http://localhost:8000"
}

async function ingestProducts(products: any[], keyword: string): Promise<any> {
  try {
    const backendUrl = await getBackendUrl()
    const payload = products.map((p: any) => ({
      itemid: Number(p.itemid),
      shopid: Number(p.shopid),
      name: p.name || '',
      price: (p.price || 0) > 100000 ? (p.price / 100000) : (p.price || 0),
      sold: p.sold || 0,
      historical_sold: p.historical_sold || 0,
      stock: p.stock || 0,
      rating: p.item_rating?.rating_star || 0,
      review_count: p.cmt_count || p.item_rating?.rating_count?.[0] || 0,
      shop_name: p.shop_name || '',
      shop_location: p.shop_location || p.shop_location_tr || '',
      is_ad: !!p.is_ad,
      image: p.image || '',
      ctime: p.ctime || p.created_time || 0,
      is_official_shop: !!p.is_official_shop || !!p.show_official_shop_label,
      is_preferred_plus_seller: !!p.is_preferred_plus_seller,
      shopee_verified: !!p.shopee_verified || !!p.show_shopee_verified_label,
    }))

    const response = await fetch(`${backendUrl}/api/v1/products/ingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ products: payload, keyword })
    })
    if (!response.ok) return { success: false }
    return await response.json()
  } catch {
    return { success: false }
  }
}

async function enrichProducts(items: Array<{itemid: number, shopid: number}>): Promise<Record<string, any>> {
  return enrichViaBackend(items)
}

// Service worker enrichment: try backend API (server-side, no bot detection)
async function enrichViaBackend(
  items: Array<{itemid: number, shopid: number}>
): Promise<Record<string, any>> {
  try {
    const backendUrl = await getBackendUrl()
    const controller = new AbortController()
    const tid = setTimeout(() => controller.abort(), 8000)
    const response = await fetch(`${backendUrl}/api/v1/products/enrich`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
      signal: controller.signal,
    })
    clearTimeout(tid)
    if (response.ok) {
      const data = await response.json()
      const results = data.results || {}
      const enriched = Object.entries(results).filter(([_, r]: any) => r.historical_sold > 0 || r.sold > 0)
      if (enriched.length > 0) {
        console.log(`[ShopeeMax] Backend: ${enriched.length} items enriched`)
        return Object.fromEntries(enriched)
      }
    }
  } catch {}
  return {}
}

// ── Message Handlers ───────────────────────────────────────────

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "injectInterceptor" && sender.tab?.id) {
    chrome.scripting.executeScript({
      target: { tabId: sender.tab.id },
      func: shopeeMaxInterceptor,
      world: 'MAIN' as any,
      injectImmediately: true,
    }).catch(() => {});
    return;
  }

  if (request.action === "enrichViaBackend") {
    enrichViaBackend(request.items || [])
      .then(sendResponse)
      .catch(() => sendResponse({}))
    return true
  }

  if (request.action === "enrichProducts") {
    enrichProducts(request.items)
      .then(sendResponse)
      .catch(() => sendResponse({}))
    return true
  }

  if (request.action === "ingestProducts") {
    ingestProducts(request.products, request.keyword || '')
      .then(sendResponse)
      .catch(() => sendResponse({ success: false }))
    return true
  }

  if (request.action === "analyzeProduct") {
    analyzeProduct(request.data)
      .then(sendResponse)
      .catch(error => {
        const fallbackScore = calculateFallbackTrendScore(request.data)
        sendResponse({
          success: true,
          data: {
            trendScore: fallbackScore,
            salesVelocity: 0,
            recommendation: getRecommendation(fallbackScore)
          }
        })
      })
    return true
  }

  if (request.action === "trackProduct") {
    trackProduct(request.data)
      .then(sendResponse)
      .catch(error => sendResponse({ error: error.message }))
    return true
  }

  if (request.action === "getBackendUrl") {
    getBackendUrl().then(sendResponse)
    return true
  }

  if (request.action === "setBackendUrl") {
    chrome.storage.local.set({ backendUrl: request.url }).then(() => {
      sendResponse({ success: true })
    })
    return true
  }
})

async function analyzeProduct(productData: any) {
  try {
    const backendUrl = await getBackendUrl()
    const response = await fetch(`${backendUrl}/api/v1/products/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        shopee_id: productData.shopeeId,
        shop_id: productData.shopId,
        title: productData.title,
        price: productData.price,
        sales_count: productData.sales,
        rating: productData.rating,
      })
    })
    if (!response.ok) throw new Error(`API error: ${response.status}`)
    return await response.json()
  } catch {
    const fallbackScore = calculateFallbackTrendScore(productData)
    return {
      success: true,
      data: {
        trendScore: fallbackScore,
        salesVelocity: 0,
        recommendation: getRecommendation(fallbackScore)
      }
    }
  }
}

function calculateFallbackTrendScore(productData: any): number {
  let score = 0
  if (productData.sales > 10000) score += 40
  else if (productData.sales > 5000) score += 30
  else if (productData.sales > 1000) score += 20
  else if (productData.sales > 100) score += 10
  if (productData.rating >= 4.8) score += 30
  else if (productData.rating >= 4.5) score += 25
  else if (productData.rating >= 4.0) score += 15
  else if (productData.rating >= 3.5) score += 5
  const price = productData.price
  if (price >= 50000 && price <= 300000) score += 20
  else if (price >= 20000 && price <= 500000) score += 15
  else if (price > 0) score += 5
  return Math.min(score, 100)
}

function getRecommendation(score: number): string {
  if (score >= 70) return "buy"
  if (score >= 40) return "watch"
  return "avoid"
}

async function trackProduct(productData: any) {
  try {
    const backendUrl = await getBackendUrl()
    const storageResult = await chrome.storage.local.get(['trackedProducts'])
    const trackedProducts = storageResult.trackedProducts || []
    const exists = trackedProducts.some((p: any) => p.shopeeId === productData.shopeeId)

    if (!exists) {
      trackedProducts.push({
        shopeeId: productData.shopeeId,
        shopId: productData.shopId,
        title: productData.title,
        price: productData.price,
        addedAt: new Date().toISOString()
      })
      await chrome.storage.local.set({ trackedProducts })
    }

    try {
      await fetch(`${backendUrl}/api/v1/products/track`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shopee_id: productData.shopeeId,
          shop_id: productData.shopId,
          title: productData.title,
        })
      })
    } catch {}

    return { success: true, tracked: !exists }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error)
    }
  }
}

// ── Navigation Listeners ────────────────────────────────────────
// Ensure interceptor is always injected — handles SPA navigation,
// service worker wake-up, and full page reloads.

function ensureInterceptor(tabId: number, url: string) {
  if (!url.startsWith('https://shopee.co.id')) return;
  if (url.includes('/verify/')) return;
  chrome.scripting.executeScript({
    target: { tabId },
    func: shopeeMaxInterceptor,
    world: 'MAIN' as any,
    injectImmediately: true,
  }).catch(() => {});
}

// SPA navigation (pushState/replaceState)
chrome.webNavigation.onHistoryStateUpdated.addListener((details) => {
  if (details.frameId !== 0) return;
  ensureInterceptor(details.tabId, details.url);
});

// Full page loads
chrome.webNavigation.onCommitted.addListener((details) => {
  if (details.frameId !== 0) return;
  ensureInterceptor(details.tabId, details.url);
});

chrome.runtime.onInstalled.addListener(() => {
  console.log("[ShopeeMax] Extension installed")
})
