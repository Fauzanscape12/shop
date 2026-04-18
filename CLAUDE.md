# ShopeeMax Analytics

## Project Overview
Extension (sensor) + Backend (otak) untuk Shopee market intelligence.
- **Extension**: Plasmo Chrome MV3 — scrape data produk dari halaman search/kategori Shopee, tampilkan analytics widget
- **Backend**: FastAPI + PostgreSQL — enrich data (sold/rating via mobile API), tracking, keyword research, analytics

## Tech Stack
- **Extension**: Plasmo v0.90.5, TypeScript + React, Chrome MV3
- **Backend**: Python 3.11+, FastAPI, PostgreSQL (asyncpg), Redis, SQLAlchemy 2.0
- **Build Extension**: `cd extension && npm run dev` (dev) / `npx plasmo build` (prod)
- **Run Backend**: `cd backend && python -m uvicorn src.main:app --reload`

## Architecture
```
Extension (sensor)  →  POST /api/v1/products/enrich  →  Backend (otak)
                                                           ↓
                                                     Shopee Mobile API
                                                     (mall.shopee.co.id)
                                                           ↓
                                                     PostgreSQL + Redis
```

## File Utama — Extension
| File | Fungsi |
|------|--------|
| `extension/contents/SearchPageAnalytics.tsx` | Content script utama. Scraping, widget, modal, history, backend enrichment |
| `extension/contents/ProductPageAnalytics.tsx` | PDP content script. Tabbed modal (Transaksi, Affiliate, Live, Kompetitor), variant breakdown, competitor search |
| `extension/contents/inject-network-interceptor.ts` | Intercept Shopee API calls (fetch/XHR) di `document_start` |
| `extension/background.ts` | Service worker. Interceptor injection, backend communication, enrichment relay, competitor search |
| `extension/contents/SearchPageAnalytics/designTokens.ts` | Design tokens (colors, spacing, fontSize) |
| `extension/contents/SearchPageAnalytics/styles.ts` | Shared styles |
| `extension/contents/SearchPageAnalytics/types.ts` | TypeScript interfaces |

## File Utama — Backend
| File | Fungsi |
|------|--------|
| `backend/src/main.py` | FastAPI app, routers, lifespan, background scheduler |
| `backend/src/models/product.py` | SQLAlchemy models: Product, Shop, Category, SalesHistory, TrackedKeyword, TrackedShop, etc |
| `backend/src/services/shopee_mobile_client.py` | Shopee mobile API client (sold/rating data), rate limiting, web fallback |
| `backend/src/services/enrichment.py` | Product enrichment: DB cache → Shopee API → save snapshot |
| `backend/src/services/background_jobs.py` | Periodic sync: products (6h), keywords (12h), shops (24h) |
| `backend/src/api/enrich.py` | POST /api/v1/products/enrich — extension uses this |
| `backend/src/api/keywords.py` | Keyword search, tracking, history |
| `backend/src/api/shops.py` | Shop analysis, tracking |
| `backend/src/api/market_analytics.py` | Market analysis, trends, dashboard overview |

## Backend API Endpoints
- `POST /api/v1/products/enrich` — Enrich items with sold/rating (extension → backend)
- `GET /api/v1/keywords/search?q=...` — Search via mobile API
- `POST /api/v1/keywords/track` — Track keyword
- `GET /api/v1/shops/{shopid}/products` — Shop products with sold data
- `POST /api/v1/shops/track` — Track shop
- `GET /api/v1/dashboard/overview` — Dashboard stats
- `GET /api/v1/dashboard/market?keyword=...` — Market analysis

## Arsitektur Scraping
1. **API-first**: `inject-network-interceptor.ts` capture Shopee search API response
2. **Backend enrichment**: Products with sold=0 sent to `/enrich`, backend fetches via mobile API
3. **DOM fallback**: `scrapeProductsFromDOM()` jika API data kosong
4. **PDP cache**: Detail API responses cached for enrichment
5. **PDP variant**: `fetchPDPData()` via `__shopeemaxFetch` (webpack hook) → `processPDPResponse()` → postMessage ke `ProductPageAnalytics.tsx`
6. **PDP competitor**: `fetchCompetitors()` via `__shopeemaxFetch` → search API → postMessage `shopemax-competitor-data` ke `KompetitorTab`

## Shopee Data Sources
- **Mobile API** (`mall.shopee.co.id`): Still returns full sold/rating data
- **Web fallback** (`shopee.co.id/api/v4/shop/rcmd_items`): Shop products with sold
- **Web fallback** (`shopee.co.id/api/v4/recommend/recommend`): Recommendations with sold
- **Web search API** (`shopee.co.id/api/v4/search`): Sold/rating fields now return 0

## z-index Convention
- Widget: 10000
- Overlay: 99999
- Modal: 100000

## Backend Config
- Database: PostgreSQL via `DATABASE_URL` env var
- Redis: Cache + rate limiter via `REDIS_URL` env var
- Backend URL in extension: `chrome.storage.local` → `backendUrl` key (default: `http://localhost:8000`)

## Shopee PDP URL Formats
Shopee punya 2 format URL PDP — KEDUA harus di-support:
- `/Product-Name-i.{shopid}.{itemid}` (SEO format)
- `/product/{shopid}/{itemid}` (direct format)

## Shopee API Field Naming
- **Search API**: `itemid`, `shopid` (tanpa underscore)
- **PDP API** (`api/v4/pdp/get_pc`): `item_id`, `shop_id` (dengan underscore)
- Selalu resolve kedua variant: `item.itemid || item.item_id`

## Cross-World Communication (MAIN ↔ ISOLATED)
- Interceptor (MAIN world) dan content scripts (ISOLATED world) **tidak share `window` object**
- Komunikasi HARUS via `window.postMessage` — satu-satunya bridge
- Pattern: content script kirim request → interceptor respond dengan cached data
- Direct `fetch` dari ISOLATED world ke Shopee API → **403 Forbidden** (butuh anti-fraud headers)
- Gunakan `__shopeemaxFetch` (webpack hook, MAIN world) untuk API calls

## PDP Modal Tabs
| Tab | Status | Data Source |
|-----|--------|-------------|
| Transaksi | Active | PDP API (`ctime`, `historical_sold`, `price`, `stock`, `item_rating`, `liked_count`) |
| Affiliate | Placeholder | Coming Soon — Shopee tidak expose affiliate commission via API |
| Live | Placeholder | Coming Soon — Shopee tidak expose live streaming data via API |
| Kompetitor | Active | Search API via `__shopeemaxFetch` (lazy load saat tab diklik) |

### PDP PostMessage Types
| Type | Direction | Fungsi |
|------|-----------|--------|
| `shopemax-pdp-data-request` | ISOLATED → MAIN | Request PDP data dari interceptor |
| `shopemax-pdp-data-ready` | MAIN → ISOLATED | PDP data response (variant, rating, sold) |
| `shopemax-competitor-request` | ISOLATED → MAIN | Request competitor search |
| `shopemax-competitor-data` | MAIN → ISOLATED | Competitor search results |

## Known Issues / Gotchas
- Shopee DOM structure sering berubah — selector bisa break kapan saja
- API interception butuh `run_at: 'document_start'` — kalau telat, data API tidak ter-capture
- Mobile API headers harus include `X-API-SOURCE: android` untuk dapat sold data
- Rate limit Shopee: max ~1 req/sec, exponential backoff on 429
- PDP API response bisa datang SEBELUM content script mount (`document_idle`) — pakai request/response pattern, bukan hanya listen
- `plasmo dev` build butuh dev server running; untuk testing tanpa server, pakai `plasmo build` (prod) dari `build/chrome-mv3-prod/`
- `__shopeemaxFetch` bisa hang tanpa reject — selalu wrap dengan `Promise.race` + timeout
- Closure di React useEffect bisa stale — pakai `useRef` untuk track state yang perlu dicek di setTimeout/callback
