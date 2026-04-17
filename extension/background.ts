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
  (window as any).__shopeemaxInterceptorInstalled = true;
  (window as any).shopeemaxCapturedProducts = [];
  (window as any).shopeemaxPDPCache = (window as any).shopeemaxPDPCache || {};

  // ── Anti-fraud webpack hook constants ──
  const SECURITY_SDK_STRING = 'initSecuritySdk:()';
  const WEBPACK_CHUNK_ID = 88888;
  let _webpackFetchInFlight = false;

  let lastUrl = location.href;

  function postMsg(type: string, payload: any) {
    payload.source = 'shopemax-interceptor';
    payload.type = type;
    window.postMessage(payload, '*');
  }

  function onUrlChange() {
    const newUrl = location.href;
    if (newUrl === lastUrl) return;
    lastUrl = newUrl;
    (window as any).shopeemaxCapturedProducts = [];
    postMsg('shopemax-url-changed', { url: newUrl });
    setTimeout(() => fetchCurrentPage(), 800);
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

    const catMatch = path.match(/-cat\.(\d+)/);
    if (catMatch) {
      const catId = catMatch[1];
      return `/api/v4/search/search_items?by=${by}&limit=60&match_id=${catId}&newest=${newest}&order=${order}&page_type=search&scenario=PAGE_CATEGORY&source=SRP&version=2${extra}`;
    }

    return null;
  }

  function fetchCurrentPage() {
    if (!(window as any).__shopeemaxFetch) return;
    if (!isSearchPage()) return;
    if (_webpackFetchInFlight) return;
    const apiUrl = buildSearchApiUrl();
    if (!apiUrl) return;
    _webpackFetchInFlight = true;
    const fullUrl = location.origin + apiUrl;
    try {
      const result = (window as any).__shopeemaxFetch('get', fullUrl);
      if (result && typeof result.then === 'function') {
        result.then((res: any) => {
          if (res && typeof res.json === 'function') {
            // Response object (went through fetch) — interceptor already handles it
          } else if (res && typeof res === 'object') {
            // Direct JSON response from httpModule
            processSearch(fullUrl, res.data || res);
          }
        }).catch((e: any) => {
          console.warn('[ShopeeMax] Anti-fraud fetch failed:', e);
        }).finally(() => { _webpackFetchInFlight = false; });
      } else {
        _webpackFetchInFlight = false;
      }
    } catch (e) {
      console.warn('[ShopeeMax] Anti-fraud fetch error:', e);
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

    // Normalize item_card_display_* fields (Shopee 2025+ / category pages)
    // These fields often replace legacy fields on category/recommend pages
    if (!(prod.historical_sold > 0) && prod.item_card_display_sold_count) {
      const dsc = prod.item_card_display_sold_count;
      if (typeof dsc === 'object' && dsc !== null) {
        if (dsc.historical_sold_count > 0) prod.historical_sold = dsc.historical_sold_count;
        if (dsc.monthly_sold_count > 0 && !(prod.sold > 0)) prod.sold = dsc.monthly_sold_count;
      } else if (typeof dsc === 'number' && dsc > 0) {
        prod.historical_sold = dsc;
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

    return prod;
  }

  function extract(data: any): any[] {
    if (!data) return [];
    const items: any[] = [];
    if (data.sections && Array.isArray(data.sections)) {
      for (const sec of data.sections) {
        const isAd = !!(sec.type === 'ads' || sec.is_ad || sec.label === 'ads' || sec.t_id === 'ads');
        // Handle both sec.data.item (search) and sec.data.items (category/recommend)
        const secItems = sec.data?.item || sec.data?.items;
        if (Array.isArray(secItems)) {
          for (const it of secItems) items.push(mergeItem(it, isAd));
        }
      }
    }
    if (data.items && Array.isArray(data.items)) {
      for (const it of data.items) items.push(mergeItem(it, false));
    }
    // Top-level item array (some category endpoints)
    if (data.item && Array.isArray(data.item)) {
      for (const it of data.item) items.push(mergeItem(it, false));
    }
    if (Array.isArray(data)) {
      for (const it of data) items.push(mergeItem(it, false));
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

  function store(products: any[]) {
    let n = 0;
    for (let i = 0; i < products.length; i++) {
      const p = products[i];
      if (!p?.itemid) continue;
      if (!(window as any).shopeemaxCapturedProducts.some((x: any) => x.itemid === p.itemid)) {
        (window as any).shopeemaxCapturedProducts.push(p);
        n++;
      }
    }
    if (n > 0) {
      enrichFromPDPCache();
      const total = (window as any).shopeemaxCapturedProducts.length;
      try {
        postMsg('shopemax-data-ready', {
          products: JSON.parse(JSON.stringify((window as any).shopeemaxCapturedProducts)),
          count: total, newCount: n
        });
      } catch (e) {}
    }
  }

  function processPDPResponse(url: string, data: any) {
    const item = data?.data?.item || data?.item;
    if (!item) return;
    const itemId = item.itemid || item.item_id;
    const shopId = item.shopid || item.shop_id;
    if (!itemId) return;

    const key = String(itemId);
    (window as any).shopeemaxPDPCache[key] = {
      historical_sold: item.historical_sold || 0,
      sold: item.sold || 0,
      stock: item.stock || 0,
      cmt_count: item.cmt_count || 0,
      ctime: item.ctime || 0,
      item_rating: item.item_rating || null,
      shop_location: item.shop_location || '',
      is_official_shop: !!item.is_official_shop || !!item.show_official_shop_label,
      is_preferred_plus_seller: !!item.is_preferred_plus_seller,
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

    // Store & post variant data to PDP widget
    const models = item.models || [];
    if (models.length > 0) {
      const pdpVariantData = {
        itemid: itemId,
        shopid: shopId,
        name: item.name || '',
        price_min: item.price_min || 0,
        price_max: item.price_max || 0,
        historical_sold: item.historical_sold || 0,
        sold: item.sold || 0,
        stock: item.stock || 0,
        cmt_count: item.cmt_count || 0,
        item_rating: item.item_rating || null,
        shop_location: item.shop_location || '',
        shop_name: item.shop_name || '',
        is_official_shop: !!item.is_official_shop || !!item.show_official_shop_label,
        tier_variations: item.tier_variations || [],
        models: models.map((m: any) => ({
          modelid: m.modelid || m.model_id || 0,
          name: m.name || '',
          price: m.price || 0,
          stock: m.stock || 0,
          sold: m.sold || 0,
          promotionid: m.promotionid || m.promotion_id || 0,
          price_before_discount: m.price_before_discount || 0,
        })),
      };
      // Persist on window so late-loading content scripts can read it
      (window as any).shopeemaxPDPVariantData = pdpVariantData;
      postMsg('shopemax-pdp-data-ready', pdpVariantData);
    }
  }

  function processSearch(url: string, data: any) {
    if (!data || !isSearchPage()) return;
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

  // Respond to data requests from late-loading content scripts (ISOLATED world)
  window.addEventListener('message', (event) => {
    if (event.data?.type === 'shopemax-pdp-data-request') {
      if ((window as any).shopeemaxPDPVariantData) {
        postMsg('shopemax-pdp-data-ready', (window as any).shopeemaxPDPVariantData);
      } else {
        fetchPDPData();
      }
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
  try {
    const backendUrl = await getBackendUrl()
    const response = await fetch(`${backendUrl}/api/v1/products/enrich`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items })
    })
    if (!response.ok) return {}
    const data = await response.json()
    return data.results || {}
  } catch {
    return {}
  }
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

chrome.runtime.onInstalled.addListener(() => {
  console.log("[ShopeeMax] Extension installed")
})
