import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import type { PlasmoCSConfig } from 'plasmo';

export const config: PlasmoCSConfig = {
  matches: [
    'https://shopee.co.id/*'
  ],
  all_frames: false,
  run_at: "document_idle",
};

interface ProductData {
  id: string;
  title: string;
  price: number;
  sold: number;        // total penjualan (historical_sold)
  sold30d: number;     // penjualan 30 hari
  rating: number;
  image: string;
  shopLocation: string;
  ad: boolean;
  adMeta?: {
    adsid?: string;
    campaignid?: string;
    adType?: string;
    position?: number;
    estCTR?: number;
    estCPC?: number;
    estDailyBudget?: number;
    adScore?: number;
    targetKeywords?: { keyword: string; matchType: 'exact' | 'broad' | 'title'; relevance: number }[];
  };
  sellerType: 'mall' | 'star+' | 'star' | '';
  reviewCount: number;
  postingDate: string;
  postingTimestamp: number;
  trendPercentage: number;
  stock: number;
  link?: string;
}

interface SummaryData {
  totalItems: number;
  totalSales: number;       // total penjualan (historical)
  sales30Days: number;      // penjualan 30 hari
  totalRevenue: number;     // total pendapatan (historical)
  revenue30Days: number;    // pendapatan 30 hari
  avgMonthlyRevenue: number;
  salesTrend: number;
  dataSource?: 'api' | 'dom';
  // Price analytics (always available)
  avgPrice: number;
  minPrice: number;
  maxPrice: number;
  // Ad & seller stats
  adCount: number;
  adPercentage: number;
  mallCount: number;
  starPlusCount: number;
  starCount: number;
  hasSoldData: boolean;
}

interface SavedSearch {
  id: string;
  keyword: string;
  timestamp: number;
  products: ProductData[];
  summary: SummaryData;
}

// ============================================
// LOCALSTORAGE DATABASE
// ============================================

const STORAGE_KEY = 'shopemax_history';
const MAX_HISTORY = 50;

const saveToLocalStorage = (keyword: string, products: ProductData[], summary: SummaryData): boolean => {
  try {
    const history = getLocalStorage();
    const newEntry: SavedSearch = {
      id: `search-${Date.now()}`,
      keyword,
      timestamp: Date.now(),
      products,
      summary,
    };
    history.unshift(newEntry);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(0, MAX_HISTORY)));
    return true;
  } catch (error) {
    return false;
  }
};

const getLocalStorage = (): SavedSearch[] => {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (!data) return [];
    return JSON.parse(data) || [];
  } catch (error) {
    return [];
  }
};

const deleteFromLocalStorage = (id: string): boolean => {
  try {
    const history = getLocalStorage();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history.filter(entry => entry.id !== id)));
    return true;
  } catch (error) {
    return false;
  }
};

const clearLocalStorage = (): boolean => {
  try {
    localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch (error) {
    return false;
  }
};

// ============================================
// API PRODUCT CONVERSION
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
  shop_location?: string;
  is_ad?: boolean;
  adsid?: string | null;
  catid: string;
  liked_count?: number;
  cmt_count?: number;
  stock?: number;
}

const cleanProductTitle = (raw: string): string => {
  let t = raw;
  t = t.replace(/\s*-\d+%/g, '').trim();
  t = t.replace(/Rp\s*[\d.]+/g, '').trim();
  t = t.replace(/\s+\d\.\d+\s*$/g, '').trim();
  t = t.replace(/^\d\.\d+\s+/g, '').trim();
  t = t.replace(/\s*\d+\+?\s*Terjual.*$/gi, '').trim();
  t = t.replace(/\s*\d+\s*RB\+?\s*Terjual.*$/gi, '').trim();
  t = t.replace(/\s*Terjual.*$/gi, '').trim();
  t = t.replace(/\s*\d*\s*RB\+?\s*$/gi, '').trim();
  t = t.replace(/\s*Star\+?\s*$/gi, '').trim();
  t = t.replace(/\s*\/\s*Bulan\s*$/gi, '').trim();
  t = t.replace(/\s*COD\s*$/gi, '').trim();
  t = t.replace(/\s*Pilih Lokal\s*$/gi, '').trim();
  t = t.replace(/\s*\d+-\d+\s*Hari\s*$/gi, '').trim();
  t = t.replace(/\s*\+\s*$/, '').trim();
  const cities = 'Jakarta|Bandung|Surabaya|Medan|Bekasi|Tangerang|Depok|Semarang|Makassar|Bogor|Malang|Yogyakarta|Solo|Batam|Palembang|Denpasar';
  const cityRegex = new RegExp(`\\s+(${cities})(\\s+(Barat|Timur|Selatan|Utara|Pusat))?\\s*$`, 'gi');
  t = t.replace(cityRegex, '').trim();
  t = t.replace(/\s+(Kota|Kab)\.\s*\w+\s*$/gi, '').trim();
  t = t.replace(/\s+\d{1,5}\s*$/, '').trim();
  t = t.replace(/\s{2,}/g, ' ').trim();
  return t;
};

// CPC benchmark per price range (Rp) — berdasarkan data industri e-commerce SEA
const CPC_BENCHMARKS: { maxPrice: number; cpc: number }[] = [
  { maxPrice: 50000, cpc: 150 },
  { maxPrice: 150000, cpc: 300 },
  { maxPrice: 500000, cpc: 500 },
  { maxPrice: 2000000, cpc: 800 },
  { maxPrice: Infinity, cpc: 1200 },
];

// CTR benchmark per posisi iklan
const CTR_BY_POSITION: { [key: number]: number } = {
  1: 6.5, 2: 5.2, 3: 4.5, 4: 3.8, 5: 3.2,
  6: 2.7, 7: 2.3, 8: 2.0, 9: 1.7, 10: 1.5,
};

const estimateAdMetrics = (product: {
  price: number;
  sold30d: number;
  sold: number;
  rating: number;
  position: number;
  reviewCount: number;
}): { estCTR: number; estCPC: number; estDailyBudget: number; adScore: number } => {
  const pos = product.position;

  // Est. CTR berdasarkan posisi
  let estCTR = CTR_BY_POSITION[pos] || Math.max(0.8, 7 - pos * 0.5);
  // Adjust berdasarkan rating (rating tinggi = CTR lebih baik)
  if (product.rating >= 4.8) estCTR *= 1.15;
  else if (product.rating >= 4.5) estCTR *= 1.05;
  else if (product.rating < 4.0 && product.rating > 0) estCTR *= 0.85;
  // Adjust berdasarkan review count (social proof)
  if (product.reviewCount > 1000) estCTR *= 1.1;
  else if (product.reviewCount > 100) estCTR *= 1.05;
  estCTR = Math.round(estCTR * 100) / 100;

  // Est. CPC berdasarkan harga produk
  let estCPC = CPC_BENCHMARKS.find(b => product.price <= b.maxPrice)?.cpc || 300;
  // Posisi lebih tinggi = bid lebih besar
  if (pos <= 3) estCPC *= 1.4;
  else if (pos <= 6) estCPC *= 1.15;
  else if (pos > 10) estCPC *= 0.8;
  // Kompetisi: jika sold tinggi, kemungkinan keyword kompetitif → CPC lebih tinggi
  if (product.sold > 10000) estCPC *= 1.3;
  else if (product.sold > 1000) estCPC *= 1.1;
  estCPC = Math.round(estCPC);

  // Est. daily budget: asumsi 50-200 klik/hari berdasarkan posisi
  const dailyClicks = pos <= 3 ? 150 : pos <= 6 ? 100 : 50;
  const estDailyBudget = Math.round(estCPC * dailyClicks);

  // Ad Score: efektivitas iklan (0-100)
  // Faktor: conversion proxy (sold30d vs posisi), rating, review
  let adScore = 50;
  // Sold30d tinggi di posisi iklan = iklan convert dengan baik
  const expectedSold = pos <= 3 ? 200 : pos <= 6 ? 100 : 50;
  const conversionRatio = Math.min(product.sold30d / Math.max(expectedSold, 1), 3);
  adScore += Math.round(conversionRatio * 20);
  // Rating bonus
  if (product.rating >= 4.5) adScore += 10;
  else if (product.rating >= 4.0) adScore += 5;
  else if (product.rating < 3.5 && product.rating > 0) adScore -= 10;
  // Review bonus
  if (product.reviewCount > 500) adScore += 10;
  else if (product.reviewCount > 50) adScore += 5;
  adScore = Math.max(0, Math.min(100, adScore));

  return { estCTR, estCPC, estDailyBudget, adScore };
};

// Stopwords bahasa Indonesia untuk filtering keyword
const ID_STOPWORDS = new Set([
  'dan', 'atau', 'yang', 'di', 'ke', 'dari', 'untuk', 'dengan', 'pada',
  'ini', 'itu', 'the', 'and', 'or', 'for', 'in', 'of', 'to', 'is', 'a',
  'set', 'pcs', 'pcs', 'psc', 'pc', 'buah', 'pack', 'box', 'unit',
  'new', 'baru', 'promo', 'sale', 'hot', 'best', 'cod', 'gratis', 'free',
  'murah', 'original', 'ori', 'import', 'impor', 'premium', 'super',
]);

const extractTargetKeywords = (
  title: string,
  searchQuery: string,
): { keyword: string; matchType: 'exact' | 'broad' | 'title'; relevance: number }[] => {
  const results: { keyword: string; matchType: 'exact' | 'broad' | 'title'; relevance: number }[] = [];
  const seen = new Set<string>();

  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
  const queryNorm = normalize(searchQuery);
  const titleNorm = normalize(title);
  const queryWords = queryNorm.split(' ').filter(w => w.length > 1);
  const titleWords = titleNorm.split(' ').filter(w => w.length > 1 && !ID_STOPWORDS.has(w));

  // 1. Exact match: full query ada di title
  if (queryNorm.length > 0 && titleNorm.includes(queryNorm)) {
    results.push({ keyword: searchQuery.toLowerCase(), matchType: 'exact', relevance: 100 });
    seen.add(queryNorm);
  }

  // 2. Broad match: subset query words ada di title
  if (queryWords.length >= 2 && !seen.has(queryNorm)) {
    const matchCount = queryWords.filter(w => titleNorm.includes(w)).length;
    if (matchCount >= Math.ceil(queryWords.length * 0.5)) {
      const relevance = Math.round((matchCount / queryWords.length) * 90);
      results.push({ keyword: searchQuery.toLowerCase(), matchType: 'broad', relevance });
      seen.add(queryNorm);
    }
  }

  // 3. N-gram keywords dari title (2-3 word combos)
  for (let n = 3; n >= 2; n--) {
    if (titleWords.length < n) continue;
    for (let i = 0; i <= titleWords.length - n; i++) {
      const phrase = titleWords.slice(i, i + n).join(' ');
      if (seen.has(phrase) || phrase === queryNorm) continue;
      // Relevance: berapa banyak query words yang overlap
      const overlapCount = queryWords.filter(w => phrase.includes(w)).length;
      const titleRelevance = overlapCount > 0 ? 40 + overlapCount * 15 : 20;
      // Skip jika terlalu rendah dan sudah banyak hasil
      if (titleRelevance < 30 && results.length >= 3) continue;
      results.push({ keyword: phrase, matchType: 'title', relevance: titleRelevance });
      seen.add(phrase);
    }
  }

  // 4. Single important words dari title yang match query
  for (const w of titleWords) {
    if (seen.has(w) || w.length < 3) continue;
    const isInQuery = queryWords.includes(w);
    if (isInQuery) {
      results.push({ keyword: w, matchType: 'broad', relevance: 50 });
      seen.add(w);
    }
  }

  // Sort by relevance, limit to top 5
  return results.sort((a, b) => b.relevance - a.relevance).slice(0, 5);
};

// Parse sold count string dari Shopee display format
// "1RB+" → 1000, "2.5rb" → 2500, "10rb+" → 10000, "389" → 389
const parseSoldDisplayString = (str: string): number => {
  if (!str || typeof str !== 'string') return 0;
  const cleaned = str.replace(/[^\d.,rbRBkK+]/g, '').trim();
  const rbMatch = cleaned.match(/([\d.,]+)\s*[rRbBkK]/i);
  if (rbMatch) {
    return Math.round(parseFloat(rbMatch[1].replace(',', '.')) * 1000);
  }
  const num = parseInt(cleaned.replace(/[^0-9]/g, ''), 10);
  return num > 0 ? num : 0;
};

// Extract sold counts dari item_card_display_sold_count (Shopee 2025+ format)
// Bisa object { monthly_sold_count, historical_sold_count }, number, atau string
const extractDisplaySoldCount = (dsc: any): { monthly: number; total: number } => {
  if (!dsc) return { monthly: 0, total: 0 };
  if (typeof dsc === 'object' && dsc !== null) {
    return {
      monthly: dsc.monthly_sold_count || 0,
      total: dsc.historical_sold_count || dsc.monthly_sold_count || 0,
    };
  }
  if (typeof dsc === 'number') return { monthly: 0, total: dsc };
  if (typeof dsc === 'string') return { monthly: 0, total: parseSoldDisplayString(dsc) };
  return { monthly: 0, total: 0 };
};

const convertAPIProductToProductData = (apiProduct: any, index: number): ProductData => {
  const imageUrl = apiProduct.image
    ? `https://cf.shopee.co.id/file/${apiProduct.image}`
    : '';

  // Price: API returns price in smallest unit (divide by 100000)
  let price = 0;
  const rawPrice = apiProduct.price_min || apiProduct.price || apiProduct.price_max || 0;
  if (rawPrice > 0) {
    price = rawPrice / 100000;
    if (price < 100 || price > 500000000) {
      if (rawPrice >= 100 && rawPrice <= 500000000) {
        price = rawPrice;
      } else {
        price = 0;
      }
    }
  }
  // Fallback: item_card_display_price (Shopee 2025+)
  if (price === 0 && apiProduct.item_card_display_price != null) {
    const dp = apiProduct.item_card_display_price;
    // Bisa nested object { price: N } atau langsung number
    const dpVal = (typeof dp === 'object' && dp !== null) ? (dp.price || 0) : dp;
    if (typeof dpVal === 'number' && dpVal > 0) {
      const dpConverted = dpVal / 100000;
      if (dpConverted >= 100 && dpConverted <= 500000000) price = dpConverted;
      else if (dpVal >= 100 && dpVal <= 500000000) price = dpVal;
    } else if (typeof dpVal === 'string') {
      const num = parseInt(dpVal.replace(/[^0-9]/g, ''), 10);
      if (num >= 100 && num <= 500000000) price = num;
    }
  }

  // Sold data from intercepted API
  let soldTotal = apiProduct.historical_sold || 0;
  let sold30d = apiProduct.sold || 0;
  if (soldTotal === 0 || sold30d === 0) {
    const dsc = extractDisplaySoldCount(apiProduct.item_card_display_sold_count);
    if (soldTotal === 0) soldTotal = dsc.total;
    if (sold30d === 0) sold30d = dsc.monthly;
  }
  // Estimate sold30d from soldTotal if still 0
  if (sold30d === 0 && soldTotal > 0) {
    const ctimeForSold = apiProduct.ctime || apiProduct.created_time || 0;
    if (ctimeForSold > 0) {
      const ageInDays = Math.max((Date.now() / 1000 - ctimeForSold) / 86400, 1);
      if (ageInDays <= 30) sold30d = soldTotal;
      else sold30d = Math.round(soldTotal / (ageInDays / 30));
    } else {
      sold30d = Math.round(soldTotal * 0.1);
    }
  }
  const stock = apiProduct.stock || 0;

  // Posting date from ctime (unix timestamp)
  let postingDate = '-';
  const ctime = apiProduct.ctime || apiProduct.created_time || 0;
  if (ctime > 0) {
    const d = new Date(ctime * 1000);
    postingDate = d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  // Rating: coba field lama, fallback ke item_card_display_rating
  let rating = 0;
  const ir = apiProduct.item_rating;
  if (ir && typeof ir === 'object' && typeof ir.rating_star === 'number' && ir.rating_star > 0) {
    rating = ir.rating_star;
  } else if (typeof apiProduct.rating_star === 'number' && apiProduct.rating_star > 0) {
    rating = apiProduct.rating_star;
  } else if (typeof apiProduct.rating === 'number' && apiProduct.rating > 0 && apiProduct.rating <= 5) {
    rating = apiProduct.rating;
  }
  if (rating === 0 && apiProduct.item_card_display_rating != null) {
    const dr = (typeof apiProduct.item_card_display_rating === 'string')
      ? parseFloat(apiProduct.item_card_display_rating)
      : apiProduct.item_card_display_rating;
    if (typeof dr === 'number' && dr > 0 && dr <= 5) rating = dr;
  }
  if (rating < 0 || rating > 5) rating = 0;
  rating = Math.round(rating * 10) / 10;

  // Title: API name is already clean, do NOT apply cleanProductTitle
  let title = '';
  if (apiProduct.name && typeof apiProduct.name === 'string' && apiProduct.name.trim().length > 0) {
    title = apiProduct.name.trim();
  }
  if (title.length < 3) title = `Product ${apiProduct.itemid}`;
  if (title.length > 200) title = title.substring(0, 197) + '...';

  // Shop location: from item_basic.shop_location, fallback to shop_location_tr
  let shopLocation = 'Unknown';
  const locCandidates = [
    apiProduct.shop_location,
    apiProduct.shop_location_tr,
    apiProduct.shop_name,
  ];
  for (const loc of locCandidates) {
    if (loc && typeof loc === 'string' && loc.trim().length > 0) {
      shopLocation = loc.trim();
      break;
    }
  }

  // Ad detection: is_ad flag set by interceptor (adsid, campaignid, search_item_tracking)
  const isAd = !!apiProduct.is_ad;

  // Seller type: Mall > Star+ > Star
  let sellerType: 'mall' | 'star+' | 'star' | '' = '';
  if (apiProduct.is_official_shop || apiProduct.show_official_shop_label) {
    sellerType = 'mall';
  } else if (apiProduct.is_preferred_plus_seller) {
    sellerType = 'star+';
  } else if (apiProduct.shopee_verified || apiProduct.show_shopee_verified_label) {
    sellerType = 'star';
  }

  // Sales Velocity: bandingkan rata-rata harian 30h vs rata-rata harian sepanjang waktu
  let trendPercentage = 0;
  if (ctime > 0 && soldTotal > 0) {
    const now = Date.now() / 1000;
    const ageInDays = Math.max((now - ctime) / 86400, 1);
    const avgDailyLifetime = soldTotal / ageInDays;
    const avgDaily30d = sold30d / 30;
    trendPercentage = Math.round(((avgDaily30d - avgDailyLifetime) / avgDailyLifetime) * 100);
  } else if (sold30d > 0) {
    trendPercentage = 100;
  }

  return {
    id: `api-${apiProduct.itemid}-${apiProduct.shopid}`,
    title,
    price,
    sold: soldTotal,
    sold30d,
    rating,
    image: imageUrl,
    shopLocation,
    ad: isAd,
    adMeta: isAd ? (() => {
      const hasAdsid = apiProduct.adsid != null && apiProduct.adsid !== '' && apiProduct.adsid !== 0;
      const hasCampaign = apiProduct.campaignid != null && apiProduct.campaignid !== '' && apiProduct.campaignid !== 0;
      const hasDisplay = apiProduct.display_ad_tag && apiProduct.display_ad_tag !== 0;
      const adType = hasDisplay ? 'Display Ad' : hasAdsid ? 'Search Ad' : 'Promoted';
      const position = index + 1;
      const est = estimateAdMetrics({
        price, sold30d, sold: soldTotal, rating, position,
        reviewCount: apiProduct.cmt_count || apiProduct.comment_count || apiProduct.review_count
          || (ir && Array.isArray(ir.rating_count) ? ir.rating_count.reduce((s: number, n: number) => s + (n || 0), 0) : 0),
      });
      const searchQuery = extractKeywordFromURL();
      return {
        adsid: hasAdsid ? String(apiProduct.adsid) : undefined,
        campaignid: hasCampaign ? String(apiProduct.campaignid) : undefined,
        adType,
        position,
        estCTR: est.estCTR,
        estCPC: est.estCPC,
        estDailyBudget: est.estDailyBudget,
        adScore: est.adScore,
        targetKeywords: searchQuery ? extractTargetKeywords(title, searchQuery) : undefined,
      };
    })() : undefined,
    sellerType,
    reviewCount: apiProduct.cmt_count || apiProduct.comment_count || apiProduct.review_count
      || (ir && Array.isArray(ir.rating_count) ? ir.rating_count.reduce((s: number, n: number) => s + (n || 0), 0) : 0),
    postingDate,
    postingTimestamp: ctime,
    trendPercentage,
    stock,
    link: `/product/${apiProduct.shopid}/${apiProduct.itemid}`,
  };
};

// ============================================
// DOM SCRAPING (FALLBACK)
// ============================================

interface ProductCandidate {
  element: Element;
  score: number;
  isAd?: boolean;
}

const scrapeProductsFromDOM = (): ProductData[] => {
  const products: ProductData[] = [];
  try {
    const candidates = findProductCandidates();
    if (candidates.length === 0) return products;

    const scoredCandidates = candidates.map(c => ({
      ...c,
      score: calculateProductScore(c)
    }))
    .filter(c => c.score >= 50)
    .sort((a, b) => b.score - a.score);

    const seen = new Set<string>();
    scoredCandidates.forEach((candidate, index) => {
      try {
        const productData = extractProductData(candidate, index);
        const dedupKey = `${productData.title}-${productData.price}`;
        if (!seen.has(dedupKey) && productData.price > 0 && productData.title.length > 15) {
          seen.add(dedupKey);
          products.push(productData);
        }
      } catch (err) {}
    });
  } catch (error) {}
  return products;
};

const findProductCandidates = (): ProductCandidate[] => {
  const candidates: ProductCandidate[] = [];

  const preciseSelectors = [
    '[data-sqe="item"]',
    'a[href*="-i."]',
    'a[href*="/product/"]',
    'a[href*="/product-"]',
    '[class*="col-xs-2-4"]',
    '[class*="shopee-search-item"]',
    '[class*="product-card"]',
  ];

  for (const selector of preciseSelectors) {
    const elements = document.querySelectorAll(selector);
    if (elements.length > 0) {
      const validElements = Array.from(elements).filter(el => {
        const text = el.textContent || '';
        return /Rp\s*[\d.,]+/.test(text) && el.querySelector('img') !== null;
      });
      if (validElements.length > 0) {
        validElements.forEach((el) => {
          candidates.push({ element: el, score: 0 });
        });
        return candidates;
      }
    }
  }

  const productLinks = Array.from(document.querySelectorAll('a[href*="-i."], a[href*="/product/"], a[href*="/product-"]'));
  if (productLinks.length > 0) {
    const containersMap = new Map<Element, number>();
    productLinks.forEach(link => {
      let container: Element = link;
      let depth = 0;
      while (container && depth < 8) {
        if (container.children && container.children.length >= 2) {
          containersMap.set(container, (containersMap.get(container) || 0) + 1);
          break;
        }
        container = container.parentElement!;
        depth++;
      }
    });
    const sortedContainers = Array.from(containersMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 50);
    if (sortedContainers.length > 0) {
      sortedContainers.forEach(([container]) => {
        const text = container.textContent || '';
        if (/Rp\s*[\d.,]+/.test(text) && container.querySelector('img') !== null) {
          candidates.push({ element: container, score: 0 });
        }
      });
      if (candidates.length > 0) return candidates;
    }
  }

  const productContainers = [
    ...document.querySelectorAll('.shopee-search-item-result__item'),
    ...document.querySelectorAll('[class*="col-xs-2"]'),
    ...document.querySelectorAll('[class*="shopee-search-item"]'),
  ];
  if (productContainers.length > 0) {
    productContainers.forEach((el) => {
      const text = el.textContent || '';
      if (/Rp\s*[\d.,]+/.test(text) && el.querySelector('img') !== null) {
        candidates.push({ element: el, score: 0 });
      }
    });
  }

  return candidates;
};

const calculateProductScore = (candidate: ProductCandidate): number => {
  let score = 30;
  const element = candidate.element;
  const text = element.textContent?.trim() || '';

  if (element.querySelectorAll('img').length > 0) score += 20;
  if (/Rp\s*[\d.,]+/.test(text)) score += 20;
  if (element.querySelector('a')) score += 15;
  if (text.length > 20 && text.length < 2000) score += 10;
  if (/terjual|sold|[0-9]+\+|rb|ribu/i.test(text)) score += 5;
  if (/(\d\.\d)|★/i.test(text)) score += 2;
  if (element.getAttribute('data-sqe') === 'item') score += 10;
  if (/\b(disponsori|sponsored|iklan)\b/i.test(text) || /\bAds?\b/.test(text)) {
    score -= 5;
    candidate.isAd = true;
  }

  return Math.min(100, Math.max(0, score));
};

const extractProductData = (candidate: ProductCandidate, index: number): ProductData => {
  const element = candidate.element;
  const text = element.textContent || '';

  // Extract title
  let title = '';
  const titleOnlySelectors = ['[class*="product-title"]', '[class*="item-title"]', '[class*="name"]', '[data-sqe="name"]'];
  for (const sel of titleOnlySelectors) {
    const el = element.querySelector(sel);
    if (el) {
      const t = el.textContent?.trim() || '';
      if (t.length > 10 && t.length < 200 && !/Rp\s*\d/.test(t)) { title = t; break; }
    }
  }
  if (!title || title.length < 10) {
    const linkEl = element.querySelector('a[href*="-i."], a[href*="/product/"], a[href*="/product-"]') || element.querySelector('a');
    if (linkEl) {
      const titleAttr = linkEl.getAttribute('title') || linkEl.getAttribute('aria-label') || '';
      if (titleAttr.length > 10 && titleAttr.length < 200) title = titleAttr;
    }
  }
  if (!title || title.length < 10) {
    const titleEl = element.querySelector('a[href*="-i."], a[href*="/product/"], a[href*="/product-"]') || element.querySelector('[class*="title"]') || element.querySelector('a');
    if (titleEl) {
      let rawTitle = titleEl.textContent?.trim() || '';
      const rpMatch = rawTitle.match(/(.+?)Rp\s*\d/);
      if (rpMatch && rpMatch[1].trim().length > 10) rawTitle = rpMatch[1].trim();
      rawTitle = cleanProductTitle(rawTitle);
      if (rawTitle.length > 10 && rawTitle.length < 300) title = rawTitle;
    }
  }
  if (!title || title.length < 10) {
    const segments = (element.textContent || '').split(/Rp\s*\d|Terjual|\d+\s*RB\+/);
    for (const seg of segments) {
      const cleaned = cleanProductTitle(seg.trim());
      if (cleaned.length > 10 && cleaned.length < 200 && /[a-zA-Z]/.test(cleaned)) { title = cleaned; break; }
    }
  }

  // Extract price
  let price = 0;
  const priceSelectors = ['[class*="price"]', '[data-sqe="price"]', '[class*="Price"]'];
  for (const sel of priceSelectors) {
    const priceEls = candidate.element.querySelectorAll(sel);
    for (const el of Array.from(priceEls)) {
      const cleaned = (el.textContent || '').trim().replace(/[^0-9]/g, '');
      const parsed = parseInt(cleaned, 10);
      if (parsed >= 100 && parsed <= 500000000) { price = parsed; break; }
    }
    if (price > 0) break;
  }
  if (price === 0) {
    const priceSpans = Array.from(candidate.element.querySelectorAll('span'))
      .filter(span => {
        const t = (span.textContent || '').trim();
        return /^\d+$/.test(t) || /^Rp\s*[\d.]+$/.test(t) || /^\d{1,3}(\.\d{3})+$/.test(t);
      });
    if (priceSpans.length > 0) {
      const allParsed = priceSpans.map(s => parseInt((s.textContent || '').replace(/[^0-9]/g, ''), 10)).filter(p => p >= 100 && p <= 500000000);
      if (allParsed.length > 0) price = Math.min(...allParsed);
    }
  }
  if (price === 0) {
    const allMatches = text.match(/Rp\s*[\d.]+/gi);
    if (allMatches) {
      const validPrices = allMatches.map(m => parseInt(m.replace(/[^0-9]/g, ''), 10)).filter(p => p >= 100 && p <= 500000000);
      if (validPrices.length > 0) price = Math.min(...validPrices);
    }
  }
  if (price < 100 || price > 500000000) price = 0;

  // Extract sold
  let sold = 0;
  const terjualIndex = text.toLowerCase().indexOf('terjual');
  if (terjualIndex > 0) {
    const beforeTerjual = text.substring(Math.max(0, terjualIndex - 15), terjualIndex).trim();
    const ratingSoldMatch = beforeTerjual.match(/(\d\.\d)(\d+)$/);
    if (ratingSoldMatch) {
      const soldNum = parseInt(ratingSoldMatch[2], 10);
      if (soldNum > 0 && soldNum <= 100000) sold = soldNum;
    }
    if (sold === 0) {
      const soldMatch = beforeTerjual.match(/(\d+)\s*$/);
      if (soldMatch) {
        const soldNum = parseInt(soldMatch[1], 10);
        if (soldNum > 0 && soldNum <= 100000) sold = soldNum;
      }
    }
  }
  if (sold === 0) {
    const oldPatterns = [
      /(\d+(?:\.\d+)?)\s*rb\+?/i, /(\d+(?:\.\d+)?)\s*ribu/i,
      /(\d+(?:,\d+)?)\s*telah\s*terjual/i, /terjual\s*(\d+)/i,
      /(\d+)\+\s*terjual/i, /(\d+(?:\.\d+)?)[kK]\s*terjual/i,
    ];
    for (const pattern of oldPatterns) {
      const match = text.toLowerCase().match(pattern);
      if (match) {
        let soldNum = parseFloat(match[1].replace(',', '.'));
        if (match[0].toLowerCase().includes('rb') || match[0].toLowerCase().includes('ribu')) soldNum *= 1000;
        else if (match[0].toLowerCase().endsWith('k')) soldNum *= 1000;
        sold = Math.round(soldNum);
        break;
      }
    }
  }

  // Extract rating
  let rating = 0;
  if (terjualIndex > 0) {
    const beforeTerjual2 = text.substring(Math.max(0, terjualIndex - 15), terjualIndex).trim();
    const ratingFromConcat = beforeTerjual2.match(/(\d\.\d)/);
    if (ratingFromConcat) {
      const r = parseFloat(ratingFromConcat[1]);
      if (r >= 1.0 && r <= 5.0) rating = r;
    }
  }
  if (rating === 0) {
    const rbIndex = text.indexOf('RB');
    if (rbIndex > 0) {
      const beforeRB = text.substring(Math.max(0, rbIndex - 10), rbIndex);
      const ratingMatch = beforeRB.match(/(\d\.\d+)$/);
      if (ratingMatch) {
        const r = parseFloat(ratingMatch[1]);
        if (r >= 1.0 && r <= 5.0) rating = r;
      }
    }
  }
  if (rating === 0) {
    const ratingEl = element.querySelector('[class*="rating"], [class*="star"], [class*="Rating"]');
    if (ratingEl) {
      const r = parseFloat(ratingEl.textContent?.trim() || '');
      if (!isNaN(r) && r >= 1.0 && r <= 5.0) rating = r;
    }
  }
  const allElements = Array.from(element.querySelectorAll('*'));
  if (rating === 0) {
    for (const el of allElements) {
      const elText = (el.textContent || '').trim();
      if (elText.length >= 2 && elText.length <= 5) {
        const rMatch = elText.match(/^(\d\.\d{1,2})$/);
        if (rMatch) {
          const r = parseFloat(rMatch[1]);
          if (r >= 1.0 && r <= 5.0) { rating = r; break; }
        }
      }
    }
  }

  // Extract image
  let image = '';
  const imgEl = element.querySelector('img');
  if (imgEl) {
    image = imgEl.getAttribute('src') || imgEl.getAttribute('data-src') || imgEl.getAttribute('data-original') || '';
  }

  // Extract shop location
  let shopLocation = 'Unknown';
  const locationKeywords = [
    'Jakarta Barat', 'Jakarta Timur', 'Jakarta Selatan', 'Jakarta Utara', 'Jakarta Pusat',
    'Tangerang Selatan', 'Bekasi Barat', 'Bekasi Timur', 'Bekasi Utara', 'Bekasi Selatan',
    'Bandar Lampung', 'South Tangerang',
    'Jakarta', 'Bandung', 'Surabaya', 'Medan', 'Bekasi', 'Tangerang', 'Depok',
    'Semarang', 'Palembang', 'Makassar', 'Batam', 'Bogor', 'Pekanbaru',
    'Malang', 'Padang', 'Denpasar', 'Samarinda', 'Tasikmalaya', 'Pontianak',
    'Cimahi', 'Balikpapan', 'Jambi', 'Surakarta', 'Banjarmasin', 'Cirebon',
    'Kupang', 'Magelang', 'Ambon', 'Manado', 'Yogyakarta', 'Solo',
    'Gresik', 'Sidoarjo', 'Blitar', 'Kediri', 'Mojokerto', 'Probolinggo',
    'Pasuruan', 'Madiun', 'Banyuwangi', 'Jember', 'Lumajang', 'Tulungagung',
    'Trenggalek', 'Nganjuk', 'Magetan', 'Ponorogo', 'Pacitan', 'Bojonegoro',
    'Tuban', 'Lamongan', 'Bangkalan', 'Sampang', 'Pamekasan', 'Sumenep',
    'Kudus', 'Pati', 'Rembang', 'Blora', 'Jepara', 'Demak', 'Kendal',
    'Batang', 'Pekalongan', 'Pemalang', 'Tegal', 'Brebes', 'Cilacap',
    'Banyumas', 'Purbalingga', 'Banjarnegara', 'Kebumen', 'Purworejo',
    'Wonosobo', 'Temanggung', 'Banten',
  ];
  for (const el of allElements) {
    const elText = (el.textContent || '').trim();
    if (elText.length < 3 || elText.length > 30 || el.children.length > 1) continue;
    if (/Rp\s*\d|Terjual|Beli|\d\.\d.*RB/i.test(elText)) continue;
    for (const city of locationKeywords) {
      if (elText.toLowerCase() === city.toLowerCase() || elText.toLowerCase().startsWith(city.toLowerCase())) {
        shopLocation = elText.trim();
        break;
      }
    }
    if (shopLocation !== 'Unknown') break;
  }

  // Extract review count
  let reviewCount = 0;
  const reviewPatterns = [/(\d+)\s*ulasan/i, /(\d+)\s*review/i, /(\d+)\s*ratings?/i, /(\d+)\s*penilaian/i];
  for (const pattern of reviewPatterns) {
    const match = text.match(pattern);
    if (match) { reviewCount = parseInt(match[1], 10); break; }
  }
  if (reviewCount === 0) {
    for (const el of allElements) {
      const elText = el.textContent?.trim() || '';
      if (elText.length < 50) {
        for (const pattern of reviewPatterns) {
          const match = elText.match(pattern);
          if (match) { reviewCount = parseInt(match[1], 10); break; }
        }
        if (reviewCount > 0) break;
      }
    }
  }

  // Extract link
  const linkEl = element.querySelector('a[href*="-i."]') || element.querySelector('a[href*="/product/"]') || element.querySelector('a[href*="/product-"]');
  const link = linkEl?.getAttribute('href') || '';

  // Detect ads
  let isAd = false;
  const allChildElements = Array.from(element.querySelectorAll('*'));
  for (const el of allChildElements) {
    const elText = (el.textContent || '').trim();
    if (elText.length > 0 && elText.length <= 20) {
      if (/^(Ad|Ads|Iklan|Disponsori|Sponsored)$/i.test(elText)) { isAd = true; break; }
    }
  }
  if (!isAd) {
    const adSelectors = ['[data-sqe="ad"]', '[class*="sponsored"]', '[class*="iklan"]', '[class*="ad-label"]', '[class*="ad-badge"]', '[class*="is-ad"]', '[class*="is_ad"]'];
    for (const sel of adSelectors) {
      if (element.querySelector(sel)) { isAd = true; break; }
    }
  }

  // Trend: DOM scrape tidak punya sold30d, set 0
  let trendPercentage = 0;

  if (title.length < 15) {
    const mainLink = element.querySelector('a[href*="-i."]') || element.querySelector('a[href*="/product/"]') || element.querySelector('a[href*="/product-"]');
    if (mainLink) {
      const linkText = mainLink.textContent?.trim() || '';
      const parts = linkText.split(/Rp\s*\d+/);
      if (parts[0] && parts[0].trim().length > 15) title = parts[0].trim();
    }
  }
  if (title.length < 15) {
    const anyText = element.textContent?.substring(0, 80).trim() || '';
    title = anyText.split('\n')[0].substring(0, 80).trim() || `Produk ${index + 1}`;
  }

  return {
    id: `prod-${Date.now()}-${index}-${link.replace(/[^a-zA-Z0-9]/g, '')}`,
    title: title.substring(0, 100),
    price, sold, sold30d: 0, rating, image, shopLocation,
    ad: isAd, sellerType: '', reviewCount, postingDate: '-', postingTimestamp: 0, trendPercentage, stock: 0, link,
  };
};

// ============================================
// HEURISTIC AD DETECTION
// ============================================

const detectHeuristicAds = (products: ProductData[]): ProductData[] => {
  if (products.length < 5) return products;

  // Hitung median sold30d dari produk non-ad di posisi 6+
  // (posisi bawah biasanya organik murni)
  const lowerProducts = products.slice(5).filter(p => !p.ad && p.sold30d > 0);
  if (lowerProducts.length < 3) return products;

  const sortedSold = lowerProducts.map(p => p.sold30d).sort((a, b) => a - b);
  const medianSold = sortedSold[Math.floor(sortedSold.length / 2)];
  const avgSold = sortedSold.reduce((s, v) => s + v, 0) / sortedSold.length;
  const threshold = Math.min(medianSold, avgSold) * 0.25; // < 25% dari median = suspect

  const keyword = extractKeywordFromURL() || undefined;

  return products.map((p, i) => {
    if (p.ad) return p; // sudah terdeteksi
    // Hanya cek posisi 1-8
    if (i >= 8) return p;
    // Heuristik: posisi atas + penjualan jauh di bawah median
    const isSuspect =
      (p.sold30d < threshold && p.sold30d < medianSold * 0.3) ||
      (p.sold30d === 0 && p.sold < medianSold * 0.5) ||
      (i < 3 && p.sold30d < medianSold * 0.15);

    if (!isSuspect) return p;

    const est = estimateAdMetrics({
      price: p.price, sold30d: p.sold30d, sold: p.sold,
      rating: p.rating, position: i + 1, reviewCount: p.reviewCount,
    });

    return {
      ...p,
      ad: true,
      adMeta: {
        adType: 'Suspected Ad',
        position: i + 1,
        estCTR: est.estCTR,
        estCPC: est.estCPC,
        estDailyBudget: est.estDailyBudget,
        adScore: est.adScore,
        targetKeywords: keyword ? extractTargetKeywords(p.title, keyword) : undefined,
      },
    };
  });
};

// ============================================
// SCRAPE HYBRID
// ============================================

// Merge API data (ad detection, title, shop info) dengan DOM data (sold, rating)
const enrichAPIWithDOM = (apiProducts: ProductData[]): ProductData[] => {
  const domProducts = scrapeProductsFromDOM();
  if (domProducts.length === 0) return apiProducts;

  // Index DOM products by normalized title for matching
  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 40);
  const domMap = new Map<string, ProductData>();
  for (const dp of domProducts) {
    const key = normalize(dp.title);
    if (key.length > 5) domMap.set(key, dp);
  }

  return apiProducts.map(ap => {
    const key = normalize(ap.title);
    const dom = domMap.get(key);
    if (!dom) return ap;

    return {
      ...ap,
      // Sold: prefer DOM jika API return 0
      sold: ap.sold > 0 ? ap.sold : dom.sold,
      sold30d: ap.sold30d > 0 ? ap.sold30d : (dom.sold30d > 0 ? dom.sold30d : dom.sold),
      // Rating: prefer DOM jika API return 0
      rating: ap.rating > 0 ? ap.rating : dom.rating,
      // Review: prefer DOM jika API return 0
      reviewCount: ap.reviewCount > 0 ? ap.reviewCount : dom.reviewCount,
      // Shop location: prefer API, fallback DOM
      shopLocation: ap.shopLocation !== 'Unknown' ? ap.shopLocation : dom.shopLocation,
    };
  });
};

const scrapeProductsHybrid = (apiProducts?: any[]): { products: ProductData[], source: 'api' | 'dom' } => {
  if (apiProducts && apiProducts.length > 0) {
    const converted = apiProducts.map((p, i) => convertAPIProductToProductData(p, i));
    if (converted.length > 0) {
      // Cek apakah API punya data sold yang valid
      const hasSoldData = converted.some(p => p.sold > 0 || p.sold30d > 0);
      if (hasSoldData) {
        return { products: detectHeuristicAds(converted), source: 'api' };
      }
      // API sold semua 0 → enrich dengan DOM data
      const enriched = enrichAPIWithDOM(converted);
      return { products: detectHeuristicAds(enriched), source: 'api' };
    }
  }

  return { products: scrapeProductsFromDOM(), source: 'dom' };
};

// ============================================
// CALCULATE SUMMARY
// ============================================

const calculateSummary = (products: ProductData[], source: 'api' | 'dom' = 'dom'): SummaryData => {
  const totalItems = products.length;
  const totalSales = products.reduce((sum, p) => sum + p.sold, 0);
  const sales30Days = products.reduce((sum, p) => sum + p.sold30d, 0);
  const totalRevenue = products.reduce((sum, p) => sum + (p.price * p.sold), 0);
  const revenue30Days = products.reduce((sum, p) => sum + (p.price * p.sold30d), 0);
  const avgMonthlyRevenue = totalItems > 0 ? revenue30Days / totalItems : 0;
  const salesTrend = totalItems > 0
    ? Math.round(products.reduce((sum, p) => sum + p.trendPercentage, 0) / totalItems)
    : 0;

  const prices = products.map(p => p.price).filter(p => p > 0);
  const avgPrice = prices.length > 0 ? Math.round(prices.reduce((s, p) => s + p, 0) / prices.length) : 0;
  const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
  const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;

  const adCount = products.filter(p => p.ad).length;
  const adPercentage = totalItems > 0 ? Math.round((adCount / totalItems) * 100) : 0;
  const mallCount = products.filter(p => p.sellerType === 'mall').length;
  const starPlusCount = products.filter(p => p.sellerType === 'star+').length;
  const starCount = products.filter(p => p.sellerType === 'star').length;
  const hasSoldData = totalSales > 0 || sales30Days > 0;

  return {
    totalItems, totalSales, sales30Days, totalRevenue, revenue30Days,
    avgMonthlyRevenue, salesTrend, dataSource: source,
    avgPrice, minPrice, maxPrice,
    adCount, adPercentage, mallCount, starPlusCount, starCount, hasSoldData,
  };
};

// ============================================
// SAVE & EXPORT
// ============================================

const saveToStorage = (keyword: string, products: ProductData[], summary: SummaryData): boolean => {
  const success = saveToLocalStorage(keyword, products, summary);
  if (success) {
    alert(`Data berhasil disimpan!\n\nKeyword: ${keyword}\nTotal: ${products.length} produk\n\nBuka "View History" untuk melihat semua data tersimpan.`);
  } else {
    alert('Gagal menyimpan data.');
  }
  return success;
};

const exportToCSV = (products: ProductData[], keyword: string) => {
  try {
    if (products.length === 0) { alert('Tidak ada produk untuk di-export.'); return; }
    const headers = ['No', 'Nama Produk', 'Tipe Seller', 'Iklan', 'Trend (%)', 'Ulasan', 'Rating', 'Harga (Rp)', 'Penjualan /Bulan', 'Total Penjualan', 'Omset /Bulan (Rp)', 'Total Omset (Rp)', 'Diposting', 'Lokasi', 'Gambar', 'Link'];
    const csvRows = [headers.join(',')];
    products.forEach((product, index) => {
      csvRows.push([
        index + 1,
        `"${product.title.replace(/"/g, '""')}"`,
        product.sellerType || '-',
        product.ad ? 'Ya' : 'Tidak',
        product.trendPercentage,
        product.reviewCount,
        product.rating > 0 ? product.rating.toFixed(1) : '0',
        product.price,
        product.sold30d,
        product.sold,
        product.price * product.sold30d,
        product.price * product.sold,
        `"${product.postingDate.replace(/"/g, '""')}"`,
        `"${product.shopLocation.replace(/"/g, '""')}"`,
        product.image,
        `"https://shopee.co.id${product.link || ''}"`,
      ].join(','));
    });
    const BOM = '\uFEFF';
    const blob = new Blob([BOM + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    const now = new Date();
    const timestamp = now.toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const safeKeyword = keyword.replace(/[^a-zA-Z0-9]/g, '_').substring(0, 30);
    link.setAttribute('download', `ShopeeMax_${safeKeyword}_${timestamp}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    alert(`Data berhasil di-export!\n\nFile: ShopeeMax_${safeKeyword}_${timestamp}.csv\nTotal: ${products.length} produk`);
  } catch (error) {
    alert('Gagal export CSV.');
  }
};

// ============================================
// FORMAT HELPERS
// ============================================

const formatCurrency = (value: number): string => {
  if (value >= 1000000000) return `Rp ${(value / 1000000000).toFixed(1)} Miliar`;
  if (value >= 1000000) return `Rp ${(value / 1000000).toFixed(1)} Juta`;
  return `Rp ${value.toLocaleString('id-ID')}`;
};

const formatNumber = (value: number): string => {
  return value.toLocaleString('id-ID');
};

// ============================================
// STYLES
// ============================================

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
  title: { margin: 0, fontSize: '20px', fontWeight: 'bold' },
  subtitle: { fontSize: '12px', opacity: 0.9 },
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
  cardLabel: { fontSize: '12px', opacity: 0.9, marginBottom: '4px' },
  cardValue: { fontSize: '20px', fontWeight: 'bold', display: 'block' },
  buttonGroup: { display: 'flex', gap: '8px' },
  button: {
    padding: '12px 16px', background: 'white', color: '#667eea',
    border: 'none', borderRadius: '8px', fontWeight: 'bold',
    cursor: 'pointer', transition: 'all 0.2s', fontSize: '14px',
  },
  buttonSecondary: {
    padding: '12px 16px', background: 'rgba(255, 255, 255, 0.2)', color: 'white',
    border: '1px solid rgba(255, 255, 255, 0.3)', borderRadius: '8px',
    fontWeight: 'bold', cursor: 'pointer', transition: 'all 0.2s', fontSize: '14px',
  },
  debugInfo: { fontSize: '11px', opacity: 0.7, marginTop: '8px', fontFamily: 'monospace' },
};

// ============================================
// UI COMPONENTS (unchanged)
// ============================================

const SummaryCard = React.memo(({ summary, onShowDetail, onSaveData, onExportCSV, onViewHistory, saved, productsCount, keyword }: {
  summary: SummaryData;
  onShowDetail: () => void;
  onSaveData: () => void;
  onExportCSV: () => void;
  onViewHistory: () => void;
  saved: boolean;
  productsCount: number;
  keyword?: string;
}) => {
  const path = window.location.pathname;
  const pageLabel = path.includes('/search') ? 'Pencarian'
    : (path.includes('-cat.') || path.includes('all_categories')) ? 'Kategori'
    : path.includes('/flash_sale') ? 'Flash Sale'
    : path.includes('/mall') ? 'Mall'
    : path.includes('/shop/') ? 'Toko'
    : path === '/' ? 'Beranda'
    : 'Halaman';
  const displayKeyword = keyword || pageLabel;
  const dataSource = summary.dataSource || 'dom';
  const isAPIData = dataSource === 'api';
  const sourceBadge = isAPIData
    ? { bg: '#dcfce7', color: '#166534', text: 'API' }
    : { bg: '#fef3c7', color: '#92400e', text: 'DOM' };

  return (
    <div style={styles.widgetContainer}>
      <div style={styles.header}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <h2 style={styles.title}>ShopeeMax Analytics</h2>
          <span style={{
            background: sourceBadge.bg, color: sourceBadge.color,
            padding: '4px 8px', borderRadius: '4px', fontSize: '11px',
            fontWeight: 'bold', fontFamily: 'monospace',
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
          background: 'rgba(255,255,255,0.1)', padding: '12px',
          borderRadius: '8px', marginBottom: '16px', textAlign: 'center',
        }}>
          <div style={{fontSize: '14px', marginBottom: '8px'}}>Tidak ada produk terdeteksi</div>
          <div style={{fontSize: '12px', opacity: 0.8}}>Pastikan halaman sudah termuat sepenuhnya</div>
          <button onClick={() => window.location.reload()} style={{
            marginTop: '8px', padding: '8px 16px', background: 'white',
            border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '12px',
          }}>Refresh Halaman</button>
        </div>
      ) : (
        <>
          <div style={styles.grid}>
            <div style={styles.card}>
              <div style={styles.cardLabel}>Total Produk</div>
              <span style={styles.cardValue}>{summary.totalItems}</span>
            </div>
            <div style={styles.card}>
              <div style={styles.cardLabel}>Rata-rata Harga</div>
              <span style={styles.cardValue}>{formatCurrency(summary.avgPrice)}</span>
            </div>
            <div style={styles.card}>
              <div style={styles.cardLabel}>Harga Terendah</div>
              <span style={styles.cardValue}>{formatCurrency(summary.minPrice)}</span>
            </div>
            <div style={styles.card}>
              <div style={styles.cardLabel}>Harga Tertinggi</div>
              <span style={styles.cardValue}>{formatCurrency(summary.maxPrice)}</span>
            </div>
            <div style={styles.card}>
              <div style={styles.cardLabel}>Iklan</div>
              <span style={styles.cardValue}>
                {summary.adCount} <span style={{fontSize: '12px', opacity: 0.7}}>({summary.adPercentage}%)</span>
              </span>
            </div>
            <div style={styles.card}>
              <div style={styles.cardLabel}>Seller Type</div>
              <span style={{...styles.cardValue, fontSize: '13px'}}>
                {summary.mallCount > 0 ? `Mall:${summary.mallCount} ` : ''}
                {summary.starPlusCount > 0 ? `Star+:${summary.starPlusCount} ` : ''}
                {summary.starCount > 0 ? `Star:${summary.starCount}` : ''}
                {summary.mallCount === 0 && summary.starPlusCount === 0 && summary.starCount === 0 ? 'Reguler' : ''}
              </span>
            </div>
          </div>
          {summary.hasSoldData && (
            <div style={{...styles.grid, marginTop: '8px'}}>
              <div style={styles.card}>
                <div style={styles.cardLabel}>Penjualan /Bulan</div>
                <span style={styles.cardValue}>{formatNumber(summary.sales30Days)}</span>
              </div>
              <div style={styles.card}>
                <div style={styles.cardLabel}>Total Penjualan</div>
                <span style={styles.cardValue}>{formatNumber(summary.totalSales)}</span>
              </div>
              <div style={styles.card}>
                <div style={styles.cardLabel}>Omset /Bulan</div>
                <span style={styles.cardValue}>{formatCurrency(summary.revenue30Days)}</span>
              </div>
              <div style={styles.card}>
                <div style={styles.cardLabel}>Total Omset</div>
                <span style={styles.cardValue}>{formatCurrency(summary.totalRevenue)}</span>
              </div>
              <div style={styles.card}>
                <div style={styles.cardLabel}>Trend Penjualan</div>
                <span style={{
                  ...styles.cardValue,
                  color: summary.salesTrend > 0 ? '#4ade80' : summary.salesTrend < 0 ? '#f87171' : 'white',
                }}>
                  {summary.salesTrend > 0 ? '+' : ''}{summary.salesTrend}%
                </span>
              </div>
            </div>
          )}
          {!summary.hasSoldData && (
            <div style={{
              background: 'rgba(255,255,255,0.08)', padding: '8px 12px',
              borderRadius: '6px', marginTop: '8px', fontSize: '11px',
              color: 'rgba(255,255,255,0.7)', lineHeight: '1.4',
            }}>
              Data penjualan tidak tersedia dari Shopee API. Klik produk untuk melihat detail penjualan secara individual.
            </div>
          )}

          <div style={styles.buttonGroup}>
            <button onClick={onSaveData} style={{
              ...styles.buttonSecondary,
              opacity: saved ? 0.7 : 1,
              cursor: saved ? 'not-allowed' : 'pointer',
            }} disabled={saved}>
              {saved ? 'Tersimpan' : 'Simpan'}
            </button>
            <button onClick={onViewHistory} style={styles.buttonSecondary}>History</button>
            <button onClick={onExportCSV} style={styles.buttonSecondary}>Export CSV</button>
            <button onClick={onShowDetail} style={styles.button}>Detail Lengkap</button>
          </div>
        </>
      )}

      <div style={styles.debugInfo}>
        Produk: {productsCount} | Iklan: {summary.adCount} | Non-iklan: {productsCount - summary.adCount}
      </div>
    </div>
  );
});

type SortKey = 'price' | 'sold' | 'sold30d' | 'rating' | 'trendPercentage' | 'reviewCount' | 'stock' | 'revenue30d' | 'revenue' | 'postingDate';
type SortDir = 'asc' | 'desc';

const ProductDetailModal: React.FC<{
  products: ProductData[];
  onClose: () => void;
}> = ({ products, onClose }) => {
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [searchText, setSearchText] = useState('');
  const [adFilter, setAdFilter] = useState<'all' | 'no-ads' | 'ads-only'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [viewMode, setViewMode] = useState<'table' | 'thumbnail'>('table');

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [onClose]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('desc'); }
  };

  const sortIndicator = (key: SortKey) => {
    if (sortKey !== key) return ' \u2195';
    return sortDir === 'asc' ? ' \u2191' : ' \u2193';
  };

  const filtered = products.filter(p => {
    if (adFilter === 'no-ads' && p.ad) return false;
    if (adFilter === 'ads-only' && !p.ad) return false;
    if (searchText && !p.title.toLowerCase().includes(searchText.toLowerCase())) return false;
    return true;
  });

  const getSortValue = (p: ProductData, key: SortKey): number => {
    if (key === 'revenue30d') return p.price * p.sold30d;
    if (key === 'revenue') return p.price * p.sold;
    if (key === 'postingDate') return p.postingTimestamp;
    return p[key] as number;
  };

  const sorted = sortKey
    ? [...filtered].sort((a, b) => sortDir === 'asc' ? getSortValue(a, sortKey) - getSortValue(b, sortKey) : getSortValue(b, sortKey) - getSortValue(a, sortKey))
    : filtered;

  const exportCSV = () => {
    const keyword = new URLSearchParams(window.location.search).get('keyword') || 'export';
    const headers = ['No', 'Nama Produk', 'Harga', 'Terjual (Total)', 'Terjual (30h)', 'Revenue (Total)', 'Revenue (30h)', 'Rating', 'Review', 'Stok', 'Lokasi', 'Seller Type', 'Ads', 'Link'];
    const esc = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
    const rows = sorted.map((p, i) => [
      i + 1, esc(p.title), p.price, p.sold, p.sold30d,
      p.price * p.sold, p.price * p.sold30d,
      p.rating, p.reviewCount, p.stock, esc(p.shopLocation),
      p.sellerType || '-', p.ad ? 'Yes' : 'No',
      esc(p.link || `https://shopee.co.id/product/${p.id}`),
    ].join(','));
    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shopeemax-${keyword}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalPages = Math.max(1, Math.ceil(sorted.length / perPage));
  const safePage = Math.min(currentPage, totalPages);
  const paged = sorted.slice((safePage - 1) * perPage, safePage * perPage);

  // Reset page saat filter/search berubah
  useEffect(() => { setCurrentPage(1); }, [searchText, adFilter, sortKey, sortDir, perPage]);

  const tableScrollRef = useRef<HTMLDivElement>(null);

  const thBase: React.CSSProperties = {
    padding: '10px 8px', borderBottom: '2px solid #e5e7eb', fontSize: '13px',
    fontWeight: '600', color: '#374151', cursor: 'pointer', userSelect: 'none',
    position: 'sticky' as const, top: 0, background: '#f9fafb', zIndex: 1,
  };

  return (
    <div
      style={{
        position: 'fixed' as const, top: 0, left: 0, right: 0, bottom: 0,
        background: 'rgba(0, 0, 0, 0.5)', display: 'flex',
        justifyContent: 'center', alignItems: 'center',
        zIndex: 99999, padding: '20px', backdropFilter: 'blur(4px)',
        animation: 'smFadeIn 0.2s ease',
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <style>{`
        @keyframes smFadeIn { from { opacity: 0; } to { opacity: 1; } }
        .sm-th:hover { background: #f3f4f6 !important; }
        .sm-btn:hover { opacity: 0.85 !important; transform: translateY(-1px) !important; }
        .sm-row:hover { background: #f0f4ff !important; }
      `}</style>
      <div
        style={{
          background: 'white', borderRadius: '12px', maxWidth: '1200px',
          width: '100%', maxHeight: '85vh', overflow: 'hidden', padding: '24px',
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
          display: 'flex', flexDirection: 'column' as const,
        }}
      >
        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          marginBottom: '16px', paddingBottom: '16px', borderBottom: '1px solid #e5e7eb',
        }}>
          <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 'bold' }}>Detail Analitik Produk</h2>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button onClick={exportCSV} className="sm-btn" style={{
              background: '#10b981', color: 'white', border: 'none', borderRadius: '6px',
              fontSize: '13px', cursor: 'pointer', padding: '6px 14px', fontWeight: 600,
              transition: 'all 0.15s',
            }}>Export CSV</button>
            <button onClick={onClose} className="sm-btn" style={{
              background: 'none', border: 'none', fontSize: '24px',
              cursor: 'pointer', padding: '8px', color: '#6b7280', transition: 'all 0.15s',
            }}>X</button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '12px', marginBottom: '16px', alignItems: 'center', flexWrap: 'wrap' }}>
          <input type="text" placeholder="Cari produk..." value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            style={{
              flex: 1, minWidth: '200px', padding: '8px 12px',
              border: '1px solid #d1d5db', borderRadius: '8px', fontSize: '14px', outline: 'none',
            }} />
          <select value={adFilter} onChange={(e) => setAdFilter(e.target.value as any)}
            style={{ padding: '6px 10px', border: '1px solid #d1d5db', borderRadius: '6px', fontSize: '13px', color: '#374151', background: 'white', cursor: 'pointer' }}>
            <option value="all">Semua ({products.length})</option>
            <option value="no-ads">Tanpa Iklan ({products.filter(p => !p.ad).length})</option>
            <option value="ads-only">Iklan Saja ({products.filter(p => p.ad).length})</option>
          </select>
          <div style={{ display: 'flex', border: '1px solid #d1d5db', borderRadius: '6px', overflow: 'hidden' }}>
            <button onClick={() => setViewMode('table')} style={{
              padding: '5px 10px', border: 'none', fontSize: '13px', cursor: 'pointer',
              background: viewMode === 'table' ? '#667eea' : 'white',
              color: viewMode === 'table' ? 'white' : '#374151',
            }}>Tabel</button>
            <button onClick={() => setViewMode('thumbnail')} style={{
              padding: '5px 10px', border: 'none', borderLeft: '1px solid #d1d5db', fontSize: '13px', cursor: 'pointer',
              background: viewMode === 'thumbnail' ? '#667eea' : 'white',
              color: viewMode === 'thumbnail' ? 'white' : '#374151',
            }}>Thumbnail</button>
          </div>
          <span style={{ fontSize: '13px', color: '#6b7280' }}>{sorted.length} / {products.length} produk</span>
        </div>

        <div ref={tableScrollRef} style={{ flex: 1, overflow: 'auto', minHeight: 0 }}>

        {viewMode === 'thumbnail' ? (() => {
          const groupLabel: React.CSSProperties = { fontSize: '10px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' as const, letterSpacing: '0.5px', marginBottom: '4px' };
          const statRow: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', fontSize: '12px', lineHeight: 1.6 };
          const statLabel: React.CSSProperties = { color: '#6b7280' };
          const statVal: React.CSSProperties = { fontWeight: '600', color: '#111827' };
          const section: React.CSSProperties = { padding: '8px 0', borderBottom: '1px solid #f3f4f6' };
          // Rata-rata organik untuk perbandingan ads
          const organics = products.filter(p => !p.ad);
          const orgAvg = organics.length > 0 ? {
            price: organics.reduce((s, p) => s + p.price, 0) / organics.length,
            sold30d: organics.reduce((s, p) => s + p.sold30d, 0) / organics.length,
            sold: organics.reduce((s, p) => s + p.sold, 0) / organics.length,
            rating: organics.reduce((s, p) => s + p.rating, 0) / organics.length,
          } : null;
          return (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '14px', padding: '4px' }}>
            {paged.map((product) => {
              const trendColor = product.trendPercentage > 0 ? '#10b981' : product.trendPercentage < 0 ? '#ef4444' : '#6b7280';
              return (
                <div key={product.id} style={{
                  border: '1px solid #e5e7eb', borderRadius: '10px', overflow: 'hidden',
                  background: 'white', transition: 'box-shadow 0.2s',
                }}>
                  <div style={{ position: 'relative' as const }}>
                    {product.image && (
                      <a href={product.link ? `https://shopee.co.id${product.link}` : '#'} target="_blank" rel="noopener noreferrer">
                        <img src={product.image} alt="" style={{ width: '100%', height: '200px', objectFit: 'cover' as const, display: 'block' }} />
                      </a>
                    )}
                    <div style={{ position: 'absolute' as const, top: '8px', left: '8px', display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                      {product.sellerType && (
                        <span style={{
                          padding: '2px 6px', borderRadius: '4px', fontSize: '10px', fontWeight: 'bold',
                          backdropFilter: 'blur(4px)', boxShadow: '0 1px 2px rgba(0,0,0,0.1)',
                          ...(product.sellerType === 'mall'
                            ? { background: 'rgba(254,226,226,0.95)', color: '#dc2626' }
                            : product.sellerType === 'star+'
                            ? { background: 'rgba(254,243,199,0.95)', color: '#b45309' }
                            : { background: 'rgba(219,234,254,0.95)', color: '#1e40af' }),
                        }}>
                          {product.sellerType === 'mall' ? 'Mall' : product.sellerType === 'star+' ? 'Star+' : 'Star'}
                        </span>
                      )}
                      {product.ad && (
                        <span style={{ padding: '2px 6px', borderRadius: '4px', fontSize: '10px', fontWeight: 'bold', background: 'rgba(254,243,199,0.95)', color: '#d97706', backdropFilter: 'blur(4px)', boxShadow: '0 1px 2px rgba(0,0,0,0.1)' }}>Ad</span>
                      )}
                    </div>
                    <div style={{ position: 'absolute' as const, top: '8px', right: '8px' }}>
                      <span style={{
                        padding: '2px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold',
                        background: product.trendPercentage > 0 ? 'rgba(209,250,229,0.95)' : product.trendPercentage < 0 ? 'rgba(254,226,226,0.95)' : 'rgba(229,231,235,0.95)',
                        color: trendColor, backdropFilter: 'blur(4px)', boxShadow: '0 1px 2px rgba(0,0,0,0.1)',
                      }}>
                        {product.trendPercentage > 0 ? '+' : ''}{product.trendPercentage}%
                      </span>
                    </div>
                  </div>

                  <div style={{ padding: '12px' }}>
                    {/* Title */}
                    <div style={{
                      fontSize: '13px', fontWeight: '600', color: '#111827', lineHeight: 1.4, marginBottom: '6px',
                      overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box',
                      WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', minHeight: '36px',
                    } as any}>
                      {product.link ? (
                        <a href={`https://shopee.co.id${product.link}`} target="_blank" rel="noopener noreferrer"
                          style={{ color: '#111827', textDecoration: 'none' }}>
                          {product.title}
                        </a>
                      ) : product.title}
                    </div>

                    {/* Harga */}
                    <div style={{ fontSize: '16px', fontWeight: 'bold', color: '#111827', marginBottom: '8px' }}>
                      {formatCurrency(product.price)}
                    </div>

                    {/* Statistik */}
                    <div style={section}>
                      <div style={groupLabel}>Statistik</div>
                      <div style={statRow}>
                        <span style={statLabel}>Rating</span>
                        <span style={{ ...statVal, color: product.rating >= 4.5 ? '#f59e0b' : '#111827' }}>
                          {product.rating > 0 ? `${product.rating.toFixed(1)} / 5.0` : '-'}
                        </span>
                      </div>
                      <div style={statRow}>
                        <span style={statLabel}>Ulasan</span>
                        <span style={statVal}>{product.reviewCount > 0 ? formatNumber(product.reviewCount) : '-'}</span>
                      </div>
                    </div>

                    {/* Penjualan */}
                    <div style={section}>
                      <div style={groupLabel}>Penjualan</div>
                      <div style={statRow}>
                        <span style={statLabel}>/Bulan</span>
                        <span style={statVal}>{formatNumber(product.sold30d)}</span>
                      </div>
                      <div style={statRow}>
                        <span style={statLabel}>Total</span>
                        <span style={statVal}>{formatNumber(product.sold)}</span>
                      </div>
                    </div>

                    {/* Omset */}
                    <div style={section}>
                      <div style={groupLabel}>Omset</div>
                      <div style={statRow}>
                        <span style={statLabel}>/Bulan</span>
                        <span style={{ ...statVal, color: '#059669' }}>{formatCurrency(product.price * product.sold30d)}</span>
                      </div>
                      <div style={statRow}>
                        <span style={statLabel}>Total</span>
                        <span style={{ ...statVal, color: '#059669' }}>{formatCurrency(product.price * product.sold)}</span>
                      </div>
                    </div>

                    {/* Info */}
                    <div style={{ paddingTop: '8px' }}>
                      <div style={groupLabel}>Info</div>
                      <div style={statRow}>
                        <span style={statLabel}>Lokasi</span>
                        <span style={{ fontSize: '12px', color: '#374151' }}>{product.shopLocation}</span>
                      </div>
                      <div style={statRow}>
                        <span style={statLabel}>Diposting</span>
                        <span style={{ fontSize: '12px', color: '#374151' }}>{product.postingDate}</span>
                      </div>
                    </div>

                    {/* Ad Detail */}
                    {product.ad && product.adMeta && (() => {
                      const meta = product.adMeta;
                      const cmp = (val: number, avg: number) => {
                        if (avg === 0) return { text: '-', color: '#6b7280' };
                        const pct = Math.round(((val - avg) / avg) * 100);
                        return pct > 0
                          ? { text: `+${pct}%`, color: '#10b981' }
                          : { text: `${pct}%`, color: '#ef4444' };
                      };
                      const scoreColor = (meta.adScore || 0) >= 70 ? '#10b981' : (meta.adScore || 0) >= 40 ? '#f59e0b' : '#ef4444';
                      const scoreLabel = (meta.adScore || 0) >= 70 ? 'Efektif' : (meta.adScore || 0) >= 40 ? 'Cukup' : 'Kurang';
                      return (
                      <div style={{ marginTop: '8px', padding: '10px', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '6px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                          <div style={{ ...groupLabel, color: '#d97706', marginBottom: 0 }}>Iklan</div>
                          {meta.adScore != null && (
                            <span style={{
                              padding: '2px 6px', borderRadius: '4px', fontSize: '10px', fontWeight: 'bold',
                              background: (meta.adScore >= 70 ? '#d1fae5' : meta.adScore >= 40 ? '#fef3c7' : '#fee2e2'),
                              color: scoreColor,
                            }}>
                              {meta.adScore}/100 {scoreLabel}
                            </span>
                          )}
                        </div>
                        <div style={statRow}>
                          <span style={statLabel}>Tipe</span>
                          <span style={{ fontSize: '12px', fontWeight: '600', color: '#d97706' }}>{meta.adType}</span>
                        </div>
                        <div style={statRow}>
                          <span style={statLabel}>Posisi</span>
                          <span style={statVal}>#{meta.position}</span>
                        </div>
                        {/* Target Keywords */}
                        {meta.targetKeywords && meta.targetKeywords.length > 0 && (
                          <>
                            <div style={{ ...groupLabel, color: '#92400e', marginTop: '8px', marginBottom: '4px', paddingTop: '6px', borderTop: '1px dashed #fde68a' }}>Target Keywords</div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '4px' }}>
                              {meta.targetKeywords.map((kw, ki) => {
                                const matchColor = kw.matchType === 'exact' ? { bg: '#dcfce7', color: '#166534', label: 'Exact' }
                                  : kw.matchType === 'broad' ? { bg: '#dbeafe', color: '#1e40af', label: 'Broad' }
                                  : { bg: '#f3f4f6', color: '#374151', label: 'Title' };
                                return (
                                  <span key={ki} style={{
                                    display: 'inline-flex', alignItems: 'center', gap: '3px',
                                    padding: '2px 6px', borderRadius: '4px', fontSize: '10px',
                                    background: matchColor.bg, color: matchColor.color,
                                    border: `1px solid ${matchColor.color}20`,
                                  }}>
                                    <span style={{ fontWeight: '600' }}>"{kw.keyword}"</span>
                                    <span style={{ opacity: 0.7, fontSize: '9px' }}>{matchColor.label} {kw.relevance}%</span>
                                  </span>
                                );
                              })}
                            </div>
                          </>
                        )}

                        {/* Estimasi Metrik */}
                        <div style={{ ...groupLabel, color: '#92400e', marginTop: '8px', marginBottom: '4px', paddingTop: '6px', borderTop: '1px dashed #fde68a' }}>Estimasi Performa</div>
                        <div style={statRow}>
                          <span style={statLabel}>Est. CTR</span>
                          <span style={{ fontSize: '12px', fontWeight: '600', color: (meta.estCTR || 0) >= 4 ? '#10b981' : (meta.estCTR || 0) >= 2 ? '#f59e0b' : '#ef4444' }}>
                            {meta.estCTR?.toFixed(2)}%
                          </span>
                        </div>
                        <div style={statRow}>
                          <span style={statLabel}>Est. CPC</span>
                          <span style={statVal}>Rp {(meta.estCPC || 0).toLocaleString('id-ID')}</span>
                        </div>
                        <div style={statRow}>
                          <span style={statLabel}>Est. Budget/hari</span>
                          <span style={statVal}>Rp {(meta.estDailyBudget || 0).toLocaleString('id-ID')}</span>
                        </div>

                        {orgAvg && (
                          <>
                            <div style={{ ...groupLabel, color: '#92400e', marginTop: '8px', marginBottom: '4px', paddingTop: '6px', borderTop: '1px dashed #fde68a' }}>vs Rata-rata Organik</div>
                            <div style={statRow}>
                              <span style={statLabel}>Harga</span>
                              <span style={{ fontSize: '12px', fontWeight: '600', color: cmp(product.price, orgAvg.price).color }}>
                                {cmp(product.price, orgAvg.price).text}
                              </span>
                            </div>
                            <div style={statRow}>
                              <span style={statLabel}>Jual 30h</span>
                              <span style={{ fontSize: '12px', fontWeight: '600', color: cmp(product.sold30d, orgAvg.sold30d).color }}>
                                {cmp(product.sold30d, orgAvg.sold30d).text}
                              </span>
                            </div>
                            <div style={statRow}>
                              <span style={statLabel}>Total Jual</span>
                              <span style={{ fontSize: '12px', fontWeight: '600', color: cmp(product.sold, orgAvg.sold).color }}>
                                {cmp(product.sold, orgAvg.sold).text}
                              </span>
                            </div>
                            <div style={statRow}>
                              <span style={statLabel}>Rating</span>
                              <span style={{ fontSize: '12px', fontWeight: '600', color: cmp(product.rating, orgAvg.rating).color }}>
                                {cmp(product.rating, orgAvg.rating).text}
                              </span>
                            </div>
                          </>
                        )}
                      </div>
                      );
                    })()}
                  </div>
                </div>
              );
            })}
          </div>
          );
        })() : (

        <table style={{ width: '100%', borderCollapse: 'collapse' as const, minWidth: '1100px' }}>
          <thead>
            <tr>
              <th style={{ ...thBase, textAlign: 'left', minWidth: '220px', cursor: 'default' }}>Produk</th>
              <th className="sm-th" onClick={() => handleSort('trendPercentage')} style={{ ...thBase, textAlign: 'center', width: '70px' }}>Trend{sortIndicator('trendPercentage')}</th>
              <th className="sm-th" onClick={() => handleSort('reviewCount')} style={{ ...thBase, textAlign: 'right', width: '65px' }}>Ulasan{sortIndicator('reviewCount')}</th>
              <th className="sm-th" onClick={() => handleSort('rating')} style={{ ...thBase, textAlign: 'center', width: '60px' }}>Rating{sortIndicator('rating')}</th>
              <th className="sm-th" onClick={() => handleSort('price')} style={{ ...thBase, textAlign: 'right', width: '100px' }}>Harga{sortIndicator('price')}</th>
              <th className="sm-th" onClick={() => handleSort('sold30d')} style={{ ...thBase, textAlign: 'right', width: '75px', whiteSpace: 'normal', lineHeight: 1.3 }}>Penjualan /Bulan{sortIndicator('sold30d')}</th>
              <th className="sm-th" onClick={() => handleSort('sold')} style={{ ...thBase, textAlign: 'right', width: '75px', whiteSpace: 'normal', lineHeight: 1.3 }}>Total Penjualan{sortIndicator('sold')}</th>
              <th className="sm-th" onClick={() => handleSort('revenue30d')} style={{ ...thBase, textAlign: 'right', width: '90px', whiteSpace: 'normal', lineHeight: 1.3 }}>Omset /Bulan{sortIndicator('revenue30d')}</th>
              <th className="sm-th" onClick={() => handleSort('revenue')} style={{ ...thBase, textAlign: 'right', width: '90px', whiteSpace: 'normal', lineHeight: 1.3 }}>Total Omset{sortIndicator('revenue')}</th>
              <th className="sm-th" onClick={() => handleSort('postingDate')} style={{ ...thBase, textAlign: 'center', width: '85px' }}>Diposting{sortIndicator('postingDate')}</th>
            </tr>
          </thead>
          <tbody>
            {paged.map((product, index) => {
              const trendColor = product.trendPercentage > 0 ? '#10b981' : product.trendPercentage < 0 ? '#ef4444' : '#6b7280';
              const rowBg = index % 2 === 0 ? '#ffffff' : '#f9fafb';
              const tdStyle: React.CSSProperties = { padding: '10px 8px', borderBottom: '1px solid #e5e7eb', fontSize: '12px' };
              return (
                <tr key={product.id} className="sm-row" style={{ background: rowBg, transition: 'background 0.15s' }}>
                  <td style={{ ...tdStyle, padding: '10px' }}>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'start' }}>
                      {product.image && (
                        <img src={product.image} alt="" style={{ width: '40px', height: '40px', objectFit: 'cover' as const, borderRadius: '4px', flexShrink: 0 }} />
                      )}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', gap: '3px', marginBottom: '2px', flexWrap: 'wrap' }}>
                          {product.sellerType && (
                            <span style={{
                              display: 'inline-block', padding: '1px 4px', borderRadius: '3px',
                              fontSize: '9px', fontWeight: 'bold', letterSpacing: '0.3px',
                              ...(product.sellerType === 'mall'
                                ? { background: '#fee2e2', color: '#dc2626' }
                                : product.sellerType === 'star+'
                                ? { background: '#fef3c7', color: '#b45309' }
                                : { background: '#dbeafe', color: '#1e40af' }),
                            }}>
                              {product.sellerType === 'mall' ? 'Mall' : product.sellerType === 'star+' ? 'Star+' : 'Star'}
                            </span>
                          )}
                          {product.ad && (
                            <span style={{
                              display: 'inline-block', padding: '1px 4px', borderRadius: '3px',
                              fontSize: '9px', fontWeight: 'bold', letterSpacing: '0.3px',
                              background: '#fef3c7', color: '#d97706',
                            }}>Ad</span>
                          )}
                        </div>
                        <div style={{ fontWeight: '500', fontSize: '12px', color: '#111827', lineHeight: 1.3,
                          overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box',
                          WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' } as any}>
                          {product.link ? (
                            <a href={`https://shopee.co.id${product.link}`} target="_blank" rel="noopener noreferrer"
                              style={{ color: '#111827', textDecoration: 'none' }}
                              onMouseEnter={(e) => (e.currentTarget.style.color = '#667eea')}
                              onMouseLeave={(e) => (e.currentTarget.style.color = '#111827')}>
                              {product.title}
                            </a>
                          ) : product.title}
                        </div>
                        <div style={{ fontSize: '10px', color: '#9ca3af', marginTop: '2px' }}>{product.shopLocation}</div>
                      </div>
                    </div>
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'center' }}>
                    <span style={{
                      padding: '2px 6px', borderRadius: '4px', fontSize: '10px', fontWeight: 'bold', display: 'inline-block',
                      background: product.trendPercentage > 0 ? '#d1fae5' : product.trendPercentage < 0 ? '#fee2e2' : '#e5e7eb',
                      color: trendColor,
                    }}>
                      {product.trendPercentage > 0 ? '+' : ''}{product.trendPercentage}%
                    </span>
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'right', color: '#6b7280' }}>{product.reviewCount > 0 ? formatNumber(product.reviewCount) : '-'}</td>
                  <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 'bold', color: product.rating >= 4.5 ? '#f59e0b' : '#6b7280' }}>
                    {product.rating > 0 ? product.rating.toFixed(1) : '-'}
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'right', fontWeight: '500' }}>{formatCurrency(product.price)}</td>
                  <td style={{ ...tdStyle, textAlign: 'right' }}>{formatNumber(product.sold30d)}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', fontWeight: '500' }}>{formatNumber(product.sold)}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', color: '#059669' }}>{formatCurrency(product.price * product.sold30d)}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', fontWeight: '500', color: '#059669' }}>{formatCurrency(product.price * product.sold)}</td>
                  <td style={{ ...tdStyle, textAlign: 'center', color: '#6b7280', fontSize: '11px' }}>{product.postingDate}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        )}
        </div>

        {totalPages > 1 && (
          <div style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            paddingTop: '12px', borderTop: '1px solid #e5e7eb', flexShrink: 0,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <span style={{ fontSize: '13px', color: '#6b7280' }}>
                {(safePage - 1) * perPage + 1}-{Math.min(safePage * perPage, sorted.length)} dari {sorted.length}
              </span>
              <select value={perPage} onChange={(e) => setPerPage(Number(e.target.value))}
                style={{ padding: '4px 8px', border: '1px solid #d1d5db', borderRadius: '6px', fontSize: '13px', color: '#374151', background: 'white', cursor: 'pointer' }}>
                {[10, 20, 50, 100].map(n => (
                  <option key={n} value={n}>{n} / hal</option>
                ))}
              </select>
            </div>
            <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
              <button onClick={() => { setCurrentPage(1); tableScrollRef.current?.scrollTo(0, 0); }}
                disabled={safePage <= 1}
                style={{ padding: '6px 10px', border: '1px solid #d1d5db', borderRadius: '6px', background: safePage <= 1 ? '#f3f4f6' : 'white', color: safePage <= 1 ? '#9ca3af' : '#374151', cursor: safePage <= 1 ? 'default' : 'pointer', fontSize: '13px' }}>
                &laquo;
              </button>
              <button onClick={() => { setCurrentPage(p => Math.max(1, p - 1)); tableScrollRef.current?.scrollTo(0, 0); }}
                disabled={safePage <= 1}
                style={{ padding: '6px 10px', border: '1px solid #d1d5db', borderRadius: '6px', background: safePage <= 1 ? '#f3f4f6' : 'white', color: safePage <= 1 ? '#9ca3af' : '#374151', cursor: safePage <= 1 ? 'default' : 'pointer', fontSize: '13px' }}>
                &lsaquo;
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter(p => p === 1 || p === totalPages || Math.abs(p - safePage) <= 2)
                .reduce<(number | string)[]>((acc, p, i, arr) => {
                  if (i > 0 && p - (arr[i - 1] as number) > 1) acc.push('...');
                  acc.push(p);
                  return acc;
                }, [])
                .map((p, i) =>
                  typeof p === 'string' ? (
                    <span key={`dot-${i}`} style={{ padding: '0 4px', color: '#9ca3af', fontSize: '13px' }}>{p}</span>
                  ) : (
                    <button key={p} onClick={() => { setCurrentPage(p); tableScrollRef.current?.scrollTo(0, 0); }}
                      style={{
                        padding: '6px 10px', border: '1px solid', borderRadius: '6px', fontSize: '13px', cursor: 'pointer',
                        ...(p === safePage
                          ? { background: '#667eea', color: 'white', borderColor: '#667eea' }
                          : { background: 'white', color: '#374151', borderColor: '#d1d5db' }),
                      }}>
                      {p}
                    </button>
                  )
                )}
              <button onClick={() => { setCurrentPage(p => Math.min(totalPages, p + 1)); tableScrollRef.current?.scrollTo(0, 0); }}
                disabled={safePage >= totalPages}
                style={{ padding: '6px 10px', border: '1px solid #d1d5db', borderRadius: '6px', background: safePage >= totalPages ? '#f3f4f6' : 'white', color: safePage >= totalPages ? '#9ca3af' : '#374151', cursor: safePage >= totalPages ? 'default' : 'pointer', fontSize: '13px' }}>
                &rsaquo;
              </button>
              <button onClick={() => { setCurrentPage(totalPages); tableScrollRef.current?.scrollTo(0, 0); }}
                disabled={safePage >= totalPages}
                style={{ padding: '6px 10px', border: '1px solid #d1d5db', borderRadius: '6px', background: safePage >= totalPages ? '#f3f4f6' : 'white', color: safePage >= totalPages ? '#9ca3af' : '#374151', cursor: safePage >= totalPages ? 'default' : 'pointer', fontSize: '13px' }}>
                &raquo;
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================
// HISTORY VIEWER COMPONENT
// ============================================

interface HistoryViewerProps {
  onClose: () => void;
}

const HistoryViewer: React.FC<HistoryViewerProps> = ({ onClose }) => {
  const [history, setHistory] = useState<SavedSearch[]>([]);
  const [selectedEntry, setSelectedEntry] = useState<SavedSearch | null>(null);

  useEffect(() => {
    setHistory(getLocalStorage());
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

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleString('id-ID', {
      day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    });
  };

  return (
    <div
      style={{
        position: 'fixed' as const, top: 0, left: 0, right: 0, bottom: 0,
        background: 'rgba(0, 0, 0, 0.5)', display: 'flex',
        justifyContent: 'center', alignItems: 'center',
        zIndex: 99999, padding: '20px', backdropFilter: 'blur(4px)',
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: 'white', borderRadius: '12px', maxWidth: '1000px',
          maxHeight: '85vh', overflow: 'auto', padding: '24px',
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)', width: '100%',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          marginBottom: '20px', paddingBottom: '16px', borderBottom: '1px solid #e5e7eb',
        }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '24px', fontWeight: 'bold' }}>History Penelusuran</h2>
            <p style={{ margin: '4px 0 0 0', color: '#6b7280', fontSize: '14px' }}>
              {history.length} data tersimpan di localStorage
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            {history.length > 0 && (
              <button onClick={handleClearAll} style={{
                padding: '8px 16px', background: '#ef4444', color: 'white',
                border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '14px', fontWeight: 'bold',
              }}>Hapus Semua</button>
            )}
            <button onClick={onClose} style={{
              background: 'none', border: 'none', fontSize: '24px',
              cursor: 'pointer', padding: '8px', color: '#6b7280',
            }}>X</button>
          </div>
        </div>

        {history.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 20px', color: '#9ca3af' }}>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>-</div>
            <div style={{ fontSize: '18px', marginBottom: '8px' }}>Belum ada history</div>
            <div style={{ fontSize: '14px' }}>Data yang Anda simpan akan muncul di sini</div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {history.map((entry) => (
              <div key={entry.id} style={{
                background: '#f9fafb', border: '1px solid #e5e7eb',
                borderRadius: '8px', padding: '16px', cursor: 'pointer', transition: 'all 0.2s',
              }} onClick={() => setSelectedEntry(entry)}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                      <span style={{
                        background: entry.summary.dataSource === 'api' ? '#dcfce7' : '#fef3c7',
                        color: entry.summary.dataSource === 'api' ? '#166534' : '#92400e',
                        padding: '2px 6px', borderRadius: '4px', fontSize: '10px',
                        fontWeight: 'bold', fontFamily: 'monospace',
                      }}>
                        {entry.summary.dataSource === 'api' ? 'API' : 'DOM'}
                      </span>
                      <span style={{ fontWeight: 'bold', fontSize: '16px', color: '#111827' }}>{entry.keyword}</span>
                    </div>
                    <div style={{ display: 'flex', gap: '16px', fontSize: '13px', color: '#6b7280' }}>
                      <span>{entry.summary.totalItems} produk</span>
                      <span>{formatCurrency(entry.summary.totalRevenue)}</span>
                      <span>{formatNumber(entry.summary.totalSales)} terjual</span>
                    </div>
                    <div style={{ fontSize: '12px', color: '#9ca3af', marginTop: '4px' }}>{formatDate(entry.timestamp)}</div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button onClick={(e) => { e.stopPropagation(); exportToCSV(entry.products, entry.keyword); }} style={{
                      padding: '6px 12px', background: '#3b82f6', color: 'white',
                      border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold',
                    }} title="Export CSV">Export</button>
                    <button onClick={(e) => { e.stopPropagation(); handleDelete(entry.id); }} style={{
                      padding: '6px 12px', background: '#ef4444', color: 'white',
                      border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold',
                    }} title="Hapus">Hapus</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {selectedEntry && (
          <div style={{
            marginTop: '20px', padding: '20px', background: '#f0f9ff',
            border: '1px solid #bae6fd', borderRadius: '8px',
          }}>
            <div style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px',
            }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 'bold' }}>Detail: {selectedEntry.keyword}</h3>
              <button onClick={() => setSelectedEntry(null)} style={{
                background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer', color: '#6b7280',
              }}>X</button>
            </div>
            <ProductDetailModal products={selectedEntry.products} onClose={() => {}} />
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================
// HELPER: Check if current page is a Shopee search/category page
// ============================================

const isShopeeSearchPage = (): boolean => {
  const path = window.location.pathname;
  return path.includes('/search') ||
         path.includes('-cat.') ||
         path.includes('/cat.') ||
         path.includes('all_categories');
};

const extractKeywordFromURL = (): string => {
  const pathname = window.location.pathname;
  if (pathname.includes('/search')) {
    return new URLSearchParams(window.location.search).get('keyword') || '';
  }
  if (pathname.includes('-cat.') || pathname.includes('all_categories')) {
    const pathMatch = pathname.match(/^\/([^-]+(?:-[^-]+)*)-cat\./);
    if (pathMatch) return pathMatch[1].replace(/-/g, ' ');
    if (pathname.includes('all_categories')) return 'All Categories';
    return pathname.split('/')[1]?.replace(/-/g, ' ') || 'Kategori';
  }
  return '';
};


// ============================================
// MAIN WIDGET COMPONENT
// ============================================

const SearchPageWidget = () => {
  const [products, setProducts] = useState<ProductData[]>([]);
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [saved, setSaved] = useState(false);
  const [keyword, setKeyword] = useState('');

  const widgetContainerRef = useRef<HTMLDivElement | null>(null);
  const widgetRootRef = useRef<any>(null);
  const modalRootRef = useRef<HTMLDivElement | null>(null);
  const modalReactRootRef = useRef<any>(null);
  const historyRootRef = useRef<HTMLDivElement | null>(null);
  const historyReactRootRef = useRef<any>(null);
  const scrapeTimerRef = useRef<NodeJS.Timeout | null>(null);
  const retryTimerRef = useRef<NodeJS.Timeout | null>(null);
  const observerRef = useRef<MutationObserver | null>(null);
  const enrichmentSentRef = useRef(false);

  // Store API products received from MAIN world via postMessage
  const apiProductsRef = useRef<any[]>([]);

  const applyEnrichmentResults = useCallback((enriched: Record<string, any>) => {
    const curItems = apiProductsRef.current;
    if (!curItems || curItems.length === 0) return;
    let changed = false;
    for (const item of curItems) {
      const data = enriched[String(item.itemid)];
      if (!data) continue;
      if (data.historical_sold > 0) { item.historical_sold = data.historical_sold; changed = true; }
      if (data.sold > 0) { item.sold = data.sold; changed = true; }
      if (data.rating > 0) { item.item_rating = { rating_star: data.rating, rating_count: [data.review_count || 0] }; changed = true; }
      if (data.review_count > 0) { item.cmt_count = data.review_count; changed = true; }
      if (data.stock > 0) { item.stock = data.stock; changed = true; }
      if (data.shop_location) { item.shop_location = data.shop_location; changed = true; }
      if (data.is_official_shop) { item.is_official_shop = true; changed = true; }
      if (data.is_preferred_plus_seller) { item.is_preferred_plus_seller = true; changed = true; }
      if (data.shopee_verified) { item.shopee_verified = true; changed = true; }
    }
    if (changed) {
      let enrichedConverted = curItems.map((p: any, i: number) => convertAPIProductToProductData(p, i));
      enrichedConverted = detectHeuristicAds(enrichedConverted);
      setProducts(enrichedConverted);
      setSummary(calculateSummary(enrichedConverted, 'api'));

      // Re-ingest with enriched data so backend cache has sold/rating
      try {
        const searchQuery = new URLSearchParams(window.location.search).get('keyword') || '';
        chrome.runtime.sendMessage({
          action: 'ingestProducts',
          products: curItems,
          keyword: searchQuery,
        });
      } catch {}
    }
  }, []);

  const processAPIData = useCallback((apiProducts?: any[]) => {
    const items = apiProducts || apiProductsRef.current;
    if (items.length === 0) return;

    let converted = items.map((p, i) => convertAPIProductToProductData(p, i));
    converted = detectHeuristicAds(converted);

    if (converted.length > 0) {
      setProducts(converted);
      setSummary(calculateSummary(converted, 'api'));
      setSaved(false);

      // Send captured products to backend for storage (async, non-blocking)
      try {
        const searchQuery = new URLSearchParams(window.location.search).get('keyword') || '';
        chrome.runtime.sendMessage({
          action: 'ingestProducts',
          products: items,
          keyword: searchQuery,
        });
      } catch {}

      // Enrichment: get exact sold data
      const needsEnrich = items.filter((p: any) => {
        if (!p.itemid || !p.shopid) return false;
        return !(p.historical_sold > 0) && !(p.sold > 0);
      });
      if (needsEnrich.length > 0 && !enrichmentSentRef.current) {
        enrichmentSentRef.current = true;
        const enrichItems = needsEnrich.map((p: any) => ({
          itemid: Number(p.itemid),
          shopid: Number(p.shopid),
        }));

        // Step 1: Try backend (server-side, no bot detection, enriches all items)
        try {
          chrome.runtime.sendMessage({
            action: 'enrichViaBackend',
            items: enrichItems,
          }, (results) => {
            if (chrome.runtime.lastError) {
              window.postMessage({ type: 'shopemax-enrich-request', items: enrichItems }, '*');
              return;
            }
            if (results && Object.keys(results).length > 0) {
              applyEnrichmentResults(results);
              // Step 2: remaining items → MAIN world item/get
              const remaining = enrichItems.filter(it => !results[String(it.itemid)]);
              if (remaining.length > 0) {
                window.postMessage({ type: 'shopemax-enrich-request', items: remaining }, '*');
              }
            } else {
              // Backend unavailable → all items go to MAIN world item/get
              window.postMessage({ type: 'shopemax-enrich-request', items: enrichItems }, '*');
            }
          });
        } catch {
          window.postMessage({ type: 'shopemax-enrich-request', items: enrichItems }, '*');
        }
      }
    }
  }, [applyEnrichmentResults]);

  const doScrape = useCallback(() => {
    if (!isShopeeSearchPage()) return;

    const { products: scrapedProducts, source } = scrapeProductsHybrid(apiProductsRef.current);

    if (scrapedProducts.length > 0) {
      setProducts(scrapedProducts);
      setSummary(calculateSummary(scrapedProducts, source));
      setSaved(false);
    }
  }, []);

  const resetAndRescrape = useCallback(() => {
    if (!isShopeeSearchPage()) {
      removeWidget();
      setProducts([]);
      setSummary(null);
      return;
    }

    setKeyword(extractKeywordFromURL());
    setSaved(false);
    apiProductsRef.current = [];

    // Wait for API data from interceptor, fallback to DOM scrape
    if (scrapeTimerRef.current) clearTimeout(scrapeTimerRef.current);
    scrapeTimerRef.current = setTimeout(() => doScrape(), 1500);
  }, [doScrape]);

  const removeWidget = useCallback(() => {
    const existing = document.getElementById('shopeemax-search-widget');
    if (existing) existing.remove();
    widgetContainerRef.current = null;
    widgetRootRef.current = null;
  }, []);

  // Setup postMessage listener (cross-world communication from MAIN world interceptor)
  useEffect(() => {
    setKeyword(extractKeywordFromURL());

    const handleMessage = (event: MessageEvent) => {
      if (event.data?.source !== 'shopemax-interceptor') return;

      if (event.data.type === 'shopemax-data-ready' && event.data.products) {
        // Cancel pending DOM scrape — fresh API data takes priority
        if (scrapeTimerRef.current) clearTimeout(scrapeTimerRef.current);
        if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
        apiProductsRef.current = event.data.products;
        processAPIData(event.data.products);
      } else if (event.data.type === 'shopemax-enrich-response' && event.data.results) {
        applyEnrichmentResults(event.data.results);
      } else if (event.data.type === 'shopemax-url-changed') {
        enrichmentSentRef.current = false;
        removeWidget();
        setProducts([]);
        setSummary(null);
        apiProductsRef.current = [];
        resetAndRescrape();
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [processAPIData, applyEnrichmentResults, resetAndRescrape, removeWidget]);

  // Initial scrape + MutationObserver
  useEffect(() => {
    if (!isShopeeSearchPage()) return;

    // DOM scrape at 2s (API data will arrive via postMessage when ready)
    scrapeTimerRef.current = setTimeout(() => doScrape(), 2000);

    // Retry at 5s if still no products from API or DOM
    retryTimerRef.current = setTimeout(() => {
      if (apiProductsRef.current.length > 0) {
        processAPIData();
      } else {
        doScrape();
      }
    }, 5000);

    // Scoped MutationObserver - only observe product containers, NOT document.body
    let observerTimeout: NodeJS.Timeout;
    const observeTarget = document.querySelector('.shopee-search-item-result__items') ||
                          document.querySelector('[class*="shopee-search-item"]') ||
                          document.querySelector('main');

    if (observeTarget) {
      const observer = new MutationObserver(() => {
        clearTimeout(observerTimeout);
        observerTimeout = setTimeout(() => doScrape(), 2000);
      });
      observer.observe(observeTarget, {
        childList: true, subtree: true, attributes: false, characterData: false,
      });
      observerRef.current = observer;
    }

    return () => {
      if (scrapeTimerRef.current) clearTimeout(scrapeTimerRef.current);
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      clearTimeout(observerTimeout);
      observerRef.current?.disconnect();
    };
  }, [processAPIData, doScrape]);

  // Widget injection & update
  useEffect(() => {
    if (!summary) return;

    const renderWidget = () => {
      if (widgetRootRef.current) {
        widgetRootRef.current.render(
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
    };

    // If widget already exists, just re-render
    if (widgetRootRef.current && document.getElementById('shopeemax-search-widget')) {
      renderWidget();
      return;
    }

    // Remove stale widget + parent container
    const existing = document.getElementById('shopeemax-search-widget');
    if (existing) {
      const parent = existing.parentElement;
      existing.remove();
      if (parent && parent.children.length === 0 && parent.classList.contains('shopeemax-inject-container')) {
        parent.remove();
      }
    }

    // Find injection point — insert BEFORE the product grid
    const injectionPoints = [
      () => {
        const grid = document.querySelector('.shopee-search-item-result__items') ||
                     document.querySelector('[class*="shopee-search-item-result"]');
        if (grid) {
          const container = document.createElement('div');
          container.className = 'shopeemax-inject-container';
          container.style.cssText = 'width: 100%;';
          grid.parentElement?.insertBefore(container, grid);
          return container;
        }
        return null;
      },
      () => {
        const firstItem = document.querySelector('[data-sqe="item"]');
        if (firstItem?.parentElement) {
          const container = document.createElement('div');
          container.className = 'shopeemax-inject-container';
          container.style.cssText = 'width: 100%;';
          firstItem.parentElement.insertBefore(container, firstItem);
          return container;
        }
        return null;
      },
      () => {
        // Last resort: fixed position — only when both selectors above truly fail
        const container = document.createElement('div');
        container.className = 'shopeemax-inject-container';
        container.style.cssText = 'position: fixed; top: 80px; right: 20px; z-index: 10000; max-width: 400px;';
        document.body.appendChild(container);
        return container;
      },
    ];

    for (const getContainer of injectionPoints) {
      try {
        const container = getContainer();
        if (container) {
          const widgetDiv = document.createElement('div');
          widgetDiv.id = 'shopeemax-search-widget';
          widgetDiv.className = 'shopeemax-widget-container';
          widgetDiv.style.cssText = 'position: relative; z-index: 10000; margin: 16px 0;';
          container.appendChild(widgetDiv);

          widgetContainerRef.current = widgetDiv;
          widgetRootRef.current = createRoot(widgetDiv);
          renderWidget();
          break;
        }
      } catch (e) {}
    }
  }, [summary, saved, keyword, products]);

  // Modal portals
  useEffect(() => {
    if (showModal) {
      if (!modalRootRef.current) {
        modalRootRef.current = document.createElement('div');
        modalRootRef.current.id = 'shopeemax-modal-root';
        document.body.appendChild(modalRootRef.current);
        modalReactRootRef.current = createRoot(modalRootRef.current);
      }
      modalReactRootRef.current.render(
        <ProductDetailModal products={products} onClose={() => setShowModal(false)} />
      );
    } else if (modalReactRootRef.current) {
      modalReactRootRef.current.render(null);
    }
  }, [showModal, products]);

  useEffect(() => {
    if (showHistory) {
      if (!historyRootRef.current) {
        historyRootRef.current = document.createElement('div');
        historyRootRef.current.id = 'shopeemax-history-root';
        document.body.appendChild(historyRootRef.current);
        historyReactRootRef.current = createRoot(historyRootRef.current);
      }
      historyReactRootRef.current.render(
        <HistoryViewer onClose={() => setShowHistory(false)} />
      );
    } else if (historyReactRootRef.current) {
      historyReactRootRef.current.render(null);
    }
  }, [showHistory]);

  return null;
};

export default SearchPageWidget;
