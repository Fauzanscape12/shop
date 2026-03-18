"""
Shopee API Client
Direct API scraping via Network Interception
100x faster than Playwright with better accuracy
"""
import asyncio
import json
import random
from typing import List, Dict, Optional, Any
from datetime import datetime
import httpx
from loguru import logger

from src.core.config import settings
from src.core.redis import cache


class ShopeeAPIClient:
    """
    Fast Shopee scraper via direct API calls
    Bypasses rendering and directly fetches from Shopee's internal API
    """

    def __init__(self):
        self.base_url = "https://shopee.co.id"
        self.api_base = "https://shopee.co.id/api/v4"

        # Headers yang dibutuhkan untuk menghindari detection
        self.headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
            "Accept": "application/json",
            "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7",
            "Accept-Encoding": "gzip, deflate, br",
            "Referer": "https://shopee.co.id/search",
            "Origin": "https://shopee.co.id",
            "Connection": "keep-alive",
            "Sec-Fetch-Dest": "empty",
            "Sec-Fetch-Mode": "cors",
            "Sec-Fetch-Site": "same-origin",
        }

        # Shopee API cookies (optional, untuk request rate yang lebih tinggi)
        self.cookies = {}

    async def _get_client(self) -> httpx.AsyncClient:
        """
        Create HTTP client with connection pooling
        """
        timeout = httpx.Timeout(30.0, connect=10.0)
        limits = httpx.Limits(max_keepalive_connections=10, max_connections=20)

        return httpx.AsyncClient(
            timeout=timeout,
            limits=limits,
            headers=self.headers,
            cookies=self.cookies,
            follow_redirects=True,
        )

    async def search_products(
        self,
        keyword: str,
        limit: int = 50,
        sort_by: str = "sales",
        offset: int = 0,
    ) -> Dict[str, Any]:
        """
        Search products via Shopee API

        Args:
            keyword: Search keyword
            limit: Maximum products to fetch (max 50 per request)
            sort_by: Sort option (sales, price_asc, price_desc, latest)
            offset: Pagination offset

        Returns:
            Dict with success status and product data
        """
        try:
            logger.info(f"[API Client] Searching: {keyword}, limit={limit}, sort={sort_by}")

            # Build API parameters
            sort_param = {
                "sales": "sales",
                "price_asc": "price_asc",
                "price_desc": "price_desc",
                "latest": "ctime",
            }.get(sort_by, "sales")

            params = {
                "by": sort_param,
                "keyword": keyword,
                "limit": limit,
                "newest": offset,
                "order": sort_param,
                "page_type": "search",
                "scenario": "PAGE_GENERAL_SEARCH",
                "version": "2",
            }

            # Endpoint: Search Items API
            url = f"{self.api_base}/search/search_items"

            async with await self._get_client() as client:
                # Add random delay untuk menghindari rate limit
                await asyncio.sleep(random.uniform(0.1, 0.5))

                response = await client.get(url, params=params)

                if response.status_code != 200:
                    logger.error(f"[API Client] HTTP {response.status_code}: {response.text}")
                    return {
                        "success": False,
                        "error": f"HTTP {response.status_code}",
                        "data": [],
                    }

                data = response.json()

                # Parse response
                if "error" in data and data["error"] != 0:
                    logger.error(f"[API Client] API Error: {data.get('message', 'Unknown error')}")
                    return {
                        "success": False,
                        "error": data.get("message", "API Error"),
                        "data": [],
                    }

                # Extract products
                products = self._parse_search_response(data)

                logger.success(f"[API Client] ✅ Found {len(products)} products")

                return {
                    "success": True,
                    "data": products,
                    "keyword": keyword,
                    "total": len(products),
                    "source": "api",
                }

        except httpx.TimeoutException:
            logger.error("[API Client] Request timeout")
            return {
                "success": False,
                "error": "Request timeout",
                "data": [],
            }
        except Exception as e:
            logger.error(f"[API Client] Error: {e}")
            return {
                "success": False,
                "error": str(e),
                "data": [],
            }

    def _parse_search_response(self, data: Dict) -> List[Dict[str, Any]]:
        """
        Parse Shopee API search response
        """
        products = []

        try:
            # Navigate ke items array
            if "data" not in data:
                return products

            items_data = data["data"]

            # Cek structure berdasarkan response
            if "sections" in items_data:
                # Format baru (2025): dengan sections
                for section in items_data["sections"]:
                    if "data" in section and "item" in section["data"]:
                        items = section["data"]["item"]
                        products.extend(self._parse_items(items))
            elif "items" in items_data:
                # Format lama: langsung items array
                items = items_data["items"]
                products.extend(self._parse_items(items))

        except Exception as e:
            logger.error(f"[API Client] Error parsing response: {e}")

        return products

    def _parse_items(self, items: List[Dict]) -> List[Dict[str, Any]]:
        """
        Parse item objects dari API response
        """
        products = []

        for item in items:
            try:
                # Cek apakah item_basic atau item_card format
                item_data = item.get("item_basic", item)

                product = {
                    # Identifiers
                    "shopee_id": str(item_data.get("itemid", "")),
                    "shop_id": str(item_data.get("shopid", "")),

                    # Product info
                    "title": item_data.get("name", ""),
                    "images": item_data.get("images", []),
                    "cover_image": f"https://cf.shopee.co.id/file/{item_data.get('image', '')}" if item_data.get("image") else "",

                    # Price (dalam 1/100000 rupiah)
                    "price": item_data.get("price", 0) / 100000,
                    "original_price": item_data.get("price_min_before_discount", 0) / 100000 or item_data.get("original_price", 0) / 100000,
                    "discount": item_data.get("show_discount", 0) or item_data.get("discount", 0),

                    # Sales data - ACCURATE!
                    "sales_count": item_data.get("sold", 0) or item_data.get("historical_sold", 0),

                    # Rating
                    "rating": item_data.get("item_rating", {}).get("rating_star", 0) or 0,
                    "review_count": item_data.get("item_rating", {}).get("rating_count", [0])[0] if item_data.get("item_rating", {}).get("rating_count") else 0,

                    # Shop info
                    "shop_name": item_data.get("shop_name", ""),

                    # Ad indicator
                    "is_ad": item_data.get("is_ad", False) or False,

                    # Category
                    "category_id": str(item_data.get("catid", "")),

                    # Additional metrics from API
                    "liked_count": item_data.get("liked_count", 0),
                    "cmt_count": item_data.get("cmt_count", 0),

                    # Stock info (jika available)
                    "stock": item_data.get("stock", 0) or 0,

                    # Raw data untuk reference
                    "raw_data": item_data,
                }

                products.append(product)

            except Exception as e:
                logger.warning(f"[API Client] Error parsing item: {e}")
                continue

        return products

    async def get_product_detail(
        self,
        item_id: str,
        shop_id: str,
    ) -> Optional[Dict[str, Any]]:
        """
        Get detailed product info via API

        Args:
            item_id: Shopee item ID
            shop_id: Shopee shop ID

        Returns:
            Product detail dict or None
        """
        try:
            url = f"{self.api_base}/item/get"

            params = {
                "itemid": item_id,
                "shopid": shop_id,
            }

            async with await self._get_client() as client:
                response = await client.get(url, params=params)

                if response.status_code != 200:
                    return None

                data = response.json()

                if "data" not in data:
                    return None

                item_data = data["data"]

                return {
                    "description": item_data.get("description", ""),
                    "variants": item_data.get("tier_variants", []),
                    "stock": item_data.get("stock", 0),
                    "sold": item_data.get("sold", 0),
                    "historical_sold": item_data.get("historical_sold", 0),
                    "raw_data": item_data,
                }

        except Exception as e:
            logger.error(f"[API Client] Error getting product detail: {e}")
            return None

    async def search_with_pagination(
        self,
        keyword: str,
        limit: int = 100,
        sort_by: str = "sales",
        per_page: int = 50,
    ) -> Dict[str, Any]:
        """
        Search dengan pagination untuk mendapatkan lebih banyak produk

        Args:
            keyword: Search keyword
            limit: Total products to fetch
            sort_by: Sort option
            per_page: Products per page (max 50)

        Returns:
            All products fetched
        """
        try:
            all_products = []
            offset = 0
            page = 1
            max_pages = (limit // per_page) + 1

            while len(all_products) < limit and page <= max_pages:
                logger.info(f"[API Client] Fetching page {page}/{max_pages}")

                result = await self.search_products(
                    keyword=keyword,
                    limit=min(per_page, limit - len(all_products)),
                    sort_by=sort_by,
                    offset=offset,
                )

                if not result["success"]:
                    logger.warning(f"[API Client] Page {page} failed, stopping pagination")
                    break

                products = result["data"]
                all_products.extend(products)

                # Jika produk kurang dari limit, berarti sudah habis
                if len(products) < per_page:
                    logger.info(f"[API Client] No more products after {len(all_products)}")
                    break

                offset += per_page
                page += 1

                # Delay antar page untuk avoid rate limit
                await asyncio.sleep(random.uniform(1.0, 2.0))

            logger.success(f"[API Client] ✅ Total fetched: {len(all_products)} products")

            return {
                "success": True,
                "data": all_products[:limit],
                "keyword": keyword,
                "total": len(all_products[:limit]),
                "source": "api",
            }

        except Exception as e:
            logger.error(f"[API Client] Error in pagination: {e}")
            return {
                "success": False,
                "error": str(e),
                "data": [],
            }


class HybridShopeeClient:
    """
    Hybrid client: API method (fast) + Playwright (fallback)
    Otomatis pilih method terbaik
    """

    def __init__(self):
        self.api_client = ShopeeAPIClient()

    async def search_products(
        self,
        keyword: str,
        limit: int = 50,
        sort_by: str = "sales",
        use_playwright_fallback: bool = True,
    ) -> Dict[str, Any]:
        """
        Search dengan hybrid approach:
        1. Coba API dulu (fast & accurate)
        2. Fallback ke Playwright jika API gagal

        Args:
            keyword: Search keyword
            limit: Max products
            sort_by: Sort option
            use_playwright_fallback: Enable/disable Playwright fallback

        Returns:
            Search results
        """
        logger.info(f"[Hybrid] Starting search: {keyword}")

        # Method 1: API (fast)
        try:
            logger.info("[Hybrid] 🚀 Trying API method...")
            result = await self.api_client.search_products(
                keyword=keyword,
                limit=limit,
                sort_by=sort_by,
            )

            if result["success"] and len(result["data"]) > 0:
                logger.success("[Hybrid] ✅ API method successful!")
                return result
            else:
                logger.warning("[Hybrid] ⚠️ API method returned no results")

        except Exception as e:
            logger.warning(f"[Hybrid] ⚠️ API method failed: {e}")

        # Method 2: Playwright (fallback)
        if use_playwright_fallback:
            try:
                logger.info("[Hybrid] 🐢 Falling back to Playwright...")

                from src.services.crawler.shopee_client import ShopeeCrawler

                async with ShopeeCrawler() as crawler:
                    result = await crawler.scrape_search_results(
                        keyword=keyword,
                        limit=limit,
                        sort_by=sort_by,
                    )

                    if result["success"]:
                        result["source"] = "playwright_fallback"
                        logger.success("[Hybrid] ✅ Playwright fallback successful!")
                        return result

            except Exception as e:
                logger.error(f"[Hybrid] ❌ Playwright fallback also failed: {e}")

        # All methods failed
        return {
            "success": False,
            "error": "All methods failed",
            "data": [],
        }


# Convenience functions
async def search_via_api(keyword: str, limit: int = 50, sort_by: str = "sales") -> Dict[str, Any]:
    """Quick search via API"""
    client = ShopeeAPIClient()
    return await client.search_products(keyword, limit, sort_by)


async def search_hybrid(keyword: str, limit: int = 50, sort_by: str = "sales") -> Dict[str, Any]:
    """Quick search with hybrid approach"""
    client = HybridShopeeClient()
    return await client.search_products(keyword, limit, sort_by)
