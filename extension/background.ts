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
  }

  const origPush = history.pushState;
  history.pushState = function(...a: any[]) { const r = origPush.apply(this, a as any); onUrlChange(); return r; };
  const origReplace = history.replaceState;
  history.replaceState = function(...a: any[]) { const r = origReplace.apply(this, a as any); onUrlChange(); return r; };
  window.addEventListener('popstate', onUrlChange);

  const searchPatterns = ['api/v4/search','api/v4/recommend','api/v4/pages','api/v4/category'];
  const detailPatterns = ['api/v4/pdp/get_pc','api/v4/item/get','api/v2/item/get'];
  function isSearchAPI(url: string) { return searchPatterns.some(p => url.includes(p)); }
  function isDetailAPI(url: string) { return detailPatterns.some(p => url.includes(p)); }
  function isSearchPage() {
    const p = location.pathname;
    return p.includes('/search') || p.includes('-cat.') || p.includes('/cat.') || p.includes('all_categories');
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
    return prod;
  }

  function extract(data: any): any[] {
    if (!data) return [];
    const items: any[] = [];
    if (data.sections && Array.isArray(data.sections)) {
      for (const sec of data.sections) {
        if (!sec.data?.item || !Array.isArray(sec.data.item)) continue;
        const isAd = !!(sec.type === 'ads' || sec.is_ad || sec.label === 'ads' || sec.t_id === 'ads');
        for (const it of sec.data.item) items.push(mergeItem(it, isAd));
      }
    }
    if (data.items && Array.isArray(data.items)) {
      for (const it of data.items) items.push(mergeItem(it, false));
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
    if (!item || !item.itemid) return;

    const key = String(item.itemid);
    (window as any).shopeemaxPDPCache[key] = {
      historical_sold: item.historical_sold || 0,
      sold: item.sold || 0,
      stock: item.stock || 0,
      cmt_count: item.cmt_count || 0,
      ctime: item.ctime || 0,
      item_rating: item.item_rating || null,
      shop_location: item.shop_location || '',
    };

    if ((window as any).shopeemaxCapturedProducts.length > 0) {
      if (enrichFromPDPCache()) {
        postMsg('shopemax-data-ready', {
          products: JSON.parse(JSON.stringify((window as any).shopeemaxCapturedProducts)),
          count: (window as any).shopeemaxCapturedProducts.length, newCount: 0, enriched: true
        });
      }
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
      shop_location: p.shop_location || '',
      is_ad: !!p.is_ad,
      image: p.image || '',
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
