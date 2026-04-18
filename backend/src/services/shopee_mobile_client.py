import asyncio
import random
import time
from typing import Dict, List, Optional, Any
from curl_cffi.requests import AsyncSession
from loguru import logger


class RateLimiter:
    def __init__(self, min_interval: float = 1.0):
        self.min_interval = min_interval
        self._last_request = 0.0

    async def wait(self):
        now = time.monotonic()
        elapsed = now - self._last_request
        if elapsed < self.min_interval:
            await asyncio.sleep(self.min_interval - elapsed + random.uniform(0.1, 0.3))
        self._last_request = time.monotonic()


MOBILE_USER_AGENTS = [
    "Android app Shopee appver=30127 app_type=1",
    "Android app Shopee appver=30126 app_type=1",
    "Android app Shopee appver=30120 app_type=1",
]

WEB_USER_AGENTS = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
]


class ShopeeMobileClient:
    """Shopee mobile API client — returns sold/rating data that web API no longer provides."""

    def __init__(self):
        self.mobile_base = "https://mall.shopee.co.id"
        self.web_base = "https://shopee.co.id"
        self.rate_limiter = RateLimiter(min_interval=1.0)
        self._backoff_until = 0.0
        self._session: Optional[AsyncSession] = None

    async def _get_session(self) -> AsyncSession:
        if self._session is None:
            self._session = AsyncSession(impersonate="chrome131", timeout=20)
        return self._session

    def _mobile_headers(self) -> Dict[str, str]:
        return {
            "User-Agent": random.choice(MOBILE_USER_AGENTS),
            "X-API-SOURCE": "android",
            "X-SHOPEE-LANGUAGE": "id",
            "X-Requested-With": "com.shopee.id",
            "Content-Type": "application/json",
            "Accept": "application/json",
            "Accept-Encoding": "gzip, deflate, br",
            "Accept-Language": "id-ID,id;q=0.9",
            "Connection": "keep-alive",
        }

    def _web_headers(self) -> Dict[str, str]:
        return {
            "User-Agent": random.choice(WEB_USER_AGENTS),
            "Accept": "application/json",
            "Accept-Encoding": "gzip, deflate, br",
            "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7",
            "Referer": "https://shopee.co.id/",
            "Origin": "https://shopee.co.id",
            "Sec-Ch-Ua": '"Chromium";v="131", "Not_A Brand";v="24"',
            "Sec-Ch-Ua-Mobile": "?0",
            "Sec-Ch-Ua-Platform": '"Windows"',
            "Sec-Fetch-Dest": "empty",
            "Sec-Fetch-Mode": "cors",
            "Sec-Fetch-Site": "same-origin",
            "Connection": "keep-alive",
        }

    async def _request(
        self, url: str, params: Dict, headers: Dict, max_retries: int = 2
    ) -> Optional[Dict]:
        if time.monotonic() < self._backoff_until:
            wait = self._backoff_until - time.monotonic()
            logger.warning(f"[ShopeeClient] Backoff active, waiting {wait:.1f}s")
            await asyncio.sleep(wait)

        await self.rate_limiter.wait()
        session = await self._get_session()

        for attempt in range(max_retries):
            try:
                resp = await session.get(url, params=params, headers=headers)

                if resp.status_code == 429:
                    backoff = (2 ** attempt) * 5
                    self._backoff_until = time.monotonic() + backoff
                    logger.warning(f"[ShopeeClient] 429 rate limited, backoff {backoff}s")
                    await asyncio.sleep(backoff)
                    continue

                if resp.status_code in (403, 418):
                    # 403/418 = Shopee anti-fraud block (requires browser cookies/JS SDK)
                    return None

                if resp.status_code != 200:
                    logger.warning(f"[ShopeeClient] HTTP {resp.status_code}: {url}")
                    if attempt < max_retries - 1:
                        await asyncio.sleep(2 ** attempt)
                    continue

                return resp.json()

            except Exception as e:
                logger.warning(f"[ShopeeClient] Error attempt {attempt+1}/{max_retries}: {e}")
                if attempt < max_retries - 1:
                    await asyncio.sleep(2 ** attempt)

        return None

    # ── Item Detail ─────────────────────────────────────────────

    async def get_item_detail(self, itemid: int, shopid: int) -> Optional[Dict[str, Any]]:
        # Try mobile API → web API fallback
        for base, headers_fn in [
            (self.mobile_base, self._mobile_headers),
            (self.web_base, self._web_headers),
        ]:
            data = await self._request(
                f"{base}/api/v4/item/get",
                params={"itemid": itemid, "shopid": shopid},
                headers=headers_fn(),
            )
            if data:
                item = data.get("data") or data.get("item")
                if item:
                    return self._extract_item_data(item)
        return None

    async def get_items_batch(
        self, items: List[Dict[str, int]], batch_size: int = 10
    ) -> Dict[int, Dict[str, Any]]:
        results: Dict[int, Dict[str, Any]] = {}

        for i in range(0, len(items), batch_size):
            batch = items[i : i + batch_size]
            tasks = [
                self.get_item_detail(item["itemid"], item["shopid"])
                for item in batch
            ]
            batch_results = await asyncio.gather(*tasks, return_exceptions=True)

            for item_req, result in zip(batch, batch_results):
                if isinstance(result, Exception):
                    logger.warning(f"[ShopeeClient] Batch item error {item_req['itemid']}: {result}")
                    continue
                if result:
                    results[item_req["itemid"]] = result

            if i + batch_size < len(items):
                await asyncio.sleep(random.uniform(1.0, 2.0))

        return results

    # ── Shop Products (web fallback — still returns sold) ────────

    async def get_shop_products(
        self, shopid: int, offset: int = 0, limit: int = 30
    ) -> List[Dict[str, Any]]:
        data = await self._request(
            f"{self.web_base}/api/v4/shop/rcmd_items",
            params={"shopid": shopid, "offset": offset, "limit": limit},
            headers=self._web_headers(),
        )
        if not data or "data" not in data:
            return []

        items = data["data"].get("items") or data["data"].get("sections", [{}])[0].get("data", {}).get("item", [])
        return [self._extract_item_data(it.get("item_basic", it)) for it in items if it]

    # ── Recommend (web fallback — still returns sold) ────────────

    async def get_recommend_products(
        self, categoryid: int = 0, limit: int = 30
    ) -> List[Dict[str, Any]]:
        data = await self._request(
            f"{self.web_base}/api/v4/recommend/recommend",
            params={"categoryid": categoryid, "limit": limit},
            headers=self._web_headers(),
        )
        if not data or "data" not in data:
            return []

        sections = data["data"].get("sections", [])
        results = []
        for sec in sections:
            items = sec.get("data", {}).get("item", [])
            for it in items:
                results.append(self._extract_item_data(it.get("item_basic", it)))
        return results

    # ── Search (mobile) ──────────────────────────────────────────

    async def search_products(
        self, keyword: str, limit: int = 50, sort_by: str = "relevancy", offset: int = 0
    ) -> List[Dict[str, Any]]:
        sort_map = {"sales": "sales", "price_asc": "price", "price_desc": "price", "latest": "ctime", "relevancy": "relevancy"}
        order_map = {"price_desc": "desc"}

        params = {
            "by": sort_map.get(sort_by, "relevancy"),
            "keyword": keyword,
            "limit": min(limit, 50),
            "newest": offset,
            "order": order_map.get(sort_by, "asc"),
            "page_type": "search",
            "version": "2",
        }

        data = await self._request(
            f"{self.mobile_base}/api/v4/search/search_items",
            params=params,
            headers=self._mobile_headers(),
        )

        if not data:
            return await self._search_web_fallback(keyword, limit, sort_by, offset)

        items_data = data.get("data", data)
        return self._extract_search_items(items_data)

    async def _search_web_fallback(
        self, keyword: str, limit: int, sort_by: str, offset: int
    ) -> List[Dict[str, Any]]:
        sort_map = {"sales": "sales", "price_asc": "price_asc", "price_desc": "price_desc", "latest": "ctime", "relevancy": "relevancy"}
        params = {
            "by": sort_map.get(sort_by, "relevancy"),
            "keyword": keyword,
            "limit": min(limit, 50),
            "newest": offset,
            "order": sort_map.get(sort_by, "relevancy"),
            "page_type": "search",
            "scenario": "PAGE_GENERAL_SEARCH",
            "version": "2",
        }

        data = await self._request(
            f"{self.web_base}/api/v4/search/search_items",
            params=params,
            headers=self._web_headers(),
        )
        if not data:
            return []

        items_data = data.get("data", data)
        return self._extract_search_items(items_data)

    def _extract_search_items(self, items_data: Dict) -> List[Dict[str, Any]]:
        results = []
        if "sections" in items_data:
            for sec in items_data["sections"]:
                sec_items = sec.get("data", {}).get("item", [])
                for it in sec_items:
                    basic = it.get("item_basic", it)
                    results.append(self._extract_item_data(basic))
        elif "items" in items_data:
            for it in items_data["items"]:
                basic = it.get("item_basic", it)
                results.append(self._extract_item_data(basic))
        return results

    # ── Data Extraction ──────────────────────────────────────────

    def _extract_item_data(self, item: Dict) -> Dict[str, Any]:
        rating_obj = item.get("item_rating") or {}
        rating_star = rating_obj.get("rating_star", 0) or 0
        rating_counts = rating_obj.get("rating_count", [0])
        review_count = rating_counts[0] if rating_counts else 0

        price_raw = item.get("price", 0) or 0
        price = price_raw / 100000 if price_raw > 100000 else price_raw

        original_price_raw = item.get("price_before_discount", 0) or item.get("price_min_before_discount", 0) or 0
        original_price = original_price_raw / 100000 if original_price_raw > 100000 else original_price_raw

        return {
            "itemid": item.get("itemid", 0),
            "shopid": item.get("shopid", 0),
            "name": item.get("name", ""),
            "price": price,
            "original_price": original_price,
            "discount": item.get("show_discount", 0) or item.get("raw_discount", 0) or 0,
            "sold": item.get("sold", 0) or 0,
            "historical_sold": item.get("historical_sold", 0) or 0,
            "stock": item.get("stock", 0) or 0,
            "rating": round(rating_star, 1),
            "review_count": review_count,
            "cmt_count": item.get("cmt_count", 0) or 0,
            "liked_count": item.get("liked_count", 0) or 0,
            "image": item.get("image", ""),
            "shop_location": item.get("shop_location", ""),
            "shop_name": item.get("shop_name", ""),
            "catid": item.get("catid", 0),
            "is_ad": bool(item.get("is_ad") or item.get("adsid") or item.get("ads_id") or item.get("campaignid")),
            "ctime": item.get("ctime", 0) or 0,
        }

    async def close(self):
        if self._session:
            await self._session.close()
            self._session = None
