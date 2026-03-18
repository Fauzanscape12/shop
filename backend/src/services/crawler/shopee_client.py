"""
Shopee Crawler Service
Advanced web scraper with anti-detection and proxy support
"""
import asyncio
import random
import json
from typing import List, Dict, Optional, Any
from datetime import datetime
from playwright.async_api import async_playwright, Browser, Page, BrowserContext
from loguru import logger

from src.core.config import settings
from src.core.redis import cache


class ShopeeCrawler:
    """
    Advanced Shopee crawler with anti-detection
    """

    def __init__(
        self,
        headless: bool = None,
        proxy: Optional[Dict[str, str]] = None,
    ):
        self.headless = headless if headless is not None else settings.CRAWLER_HEADLESS
        self.proxy = proxy
        self.browser: Optional[Browser] = None
        self.context: Optional[BrowserContext] = None
        self.page: Optional[Page] = None

    async def __aenter__(self):
        """Enter context manager"""
        await self.start()
        return self

    async def __aexit__(self, exc_type, exc_val, exc_tb):
        """Exit context manager"""
        await self.close()

    async def start(self):
        """Start browser and create context"""
        playwright = await async_playwright().start()

        # Launch browser
        self.browser = await playwright.chromium.launch(
            headless=self.headless,
            args=[
                '--disable-blink-features=AutomationControlled',
                '--disable-dev-shm-usage',
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-web-security',
                '--disable-features=IsolateOrigins,site-per-process',
            ],
        )

        # Create context with anti-detection
        self.context = await self.browser.new_context(
            viewport={'width': 1920, 'height': 1080},
            user_agent=settings.CRAWLER_USER_AGENT,
            locale='id-ID',
            timezone_id='Asia/Jakarta',
            proxy=self.proxy,
        )

        # Add stealth scripts
        await self.context.add_init_script("""
            // Remove webdriver traces
            Object.defineProperty(navigator, 'webdriver', {
                get: () => undefined,
            });

            // Mock plugins
            Object.defineProperty(navigator, 'plugins', {
                get: () => [1, 2, 3, 4, 5],
            });

            // Mock languages
            Object.defineProperty(navigator, 'languages', {
                get: () => ['id-ID', 'id', 'en-US', 'en'],
            });

            // Mock platform
            Object.defineProperty(navigator, 'platform', {
                get: () => 'Win32',
            });

            // Remove automation indicators
            window.chrome = {
                runtime: {},
            };

            // Mock permissions
            const originalQuery = window.navigator.permissions.query;
            window.navigator.permissions.query = (parameters) => (
                parameters.name === 'notifications' ?
                    Promise.resolve({ state: Notification.permission }) :
                    originalQuery(parameters)
            );
        """)

        # Create page
        self.page = await self.context.new_page()

        # Set default timeout
        self.page.set_default_timeout(settings.CRAWLER_TIMEOUT)

        logger.info("ShopeeCrawler started successfully")

    async def close(self):
        """Close browser and cleanup"""
        if self.page:
            await self.page.close()
        if self.context:
            await self.context.close()
        if self.browser:
            await self.browser.close()
        logger.info("ShopeeCrawler closed")

    async def random_delay(self, min_ms: int = 1000, max_ms: int = 3000):
        """Add random delay to mimic human behavior"""
        delay = random.randint(min_ms, max_ms)
        await asyncio.sleep(delay / 1000)

    async def scrape_search_results(
        self,
        keyword: str,
        limit: int = 50,
        sort_by: str = "sales",
    ) -> Dict[str, Any]:
        """
        Scrape search results from Shopee

        Args:
            keyword: Search keyword
            limit: Maximum number of products to scrape
            sort_by: Sort option (sales, price_asc, price_desc, latest)

        Returns:
            Dict with success status and data
        """
        try:
            # Build URL
            sort_param = {
                "sales": "sales",
                "price_asc": "price_asc",
                "price_desc": "price_desc",
                "latest": "ctime",
            }.get(sort_by, "sales")

            url = f"https://shopee.co.id/search?keyword={keyword}&sortBy={sort_param}"

            logger.info(f"Scraping search results: {keyword}, limit={limit}, sort={sort_by}")

            # Navigate to search page
            await self.page.goto(url, wait_until='networkidle', timeout=30000)

            # Wait for products to load
            await self.random_delay(2000, 4000)

            # Scroll to load more products
            products_data = []
            scroll_attempts = 0
            max_scrolls = 10

            while len(products_data) < limit and scroll_attempts < max_scrolls:
                # Extract product data from network requests
                products = await self._extract_products_from_network()

                if products:
                    new_products = [p for p in products if p not in products_data]
                    products_data.extend(new_products)
                    logger.info(f"Found {len(products_data)} products so far")

                # Scroll down
                await self.page.evaluate('window.scrollBy(0, window.innerHeight)')
                await self.random_delay(1500, 2500)

                scroll_attempts += 1

            # Limit results
            products_data = products_data[:limit]

            logger.success(f"Scraped {len(products_data)} products for keyword: {keyword}")

            return {
                "success": True,
                "data": products_data,
                "keyword": keyword,
                "total": len(products_data),
            }

        except Exception as e:
            logger.error(f"Error scraping search results: {e}")
            return {
                "success": False,
                "error": str(e),
                "data": [],
            }

    async def _extract_products_from_network(self) -> List[Dict[str, Any]]:
        """
        Extract product data from API responses
        """
        try:
            # Get response data
            products = []

            # Parse from page data
            page_data = await self.page.evaluate('''() => {
                // Try to get data from window.__INITIAL_STATE__
                if (window.__INITIAL_STATE__ && window.__INITIAL_STATE__.search) {
                    return window.__INITIAL_STATE__.search;
                }
                return null;
            }''')

            if page_data:
                products = self._parse_products_from_data(page_data)

            return products

        except Exception as e:
            logger.error(f"Error extracting products from network: {e}")
            return []

    def _parse_products_from_data(self, data: Dict) -> List[Dict[str, Any]]:
        """
        Parse product data from API response
        """
        products = []

        try:
            # This is a simplified parser
            # In production, you'd parse the actual Shopee API response structure
            if isinstance(data, dict) and 'items' in data:
                for item in data['items']:
                    if 'item_basic' in item:
                        basic = item['item_basic']
                        product = {
                            'shopee_id': str(basic.get('itemid', '')),
                            'shop_id': str(basic.get('shopid', '')),
                            'title': basic.get('name', ''),
                            'images': basic.get('images', []),
                            'cover_image': basic.get('image', ''),
                            'price': basic.get('price', 0) / 100000,  # Convert from Shopee format
                            'original_price': basic.get('original_price', 0) / 100000,
                            'discount': basic.get('discount', 0),
                            'sales_count': basic.get('sold', 0),
                            'rating': basic.get('item_rating', {}).get('rating_star', 0),
                            'review_count': basic.get('item_rating', {}).get('rating_count', [0])[0],
                            'shop_name': basic.get('shop_name', ''),
                            'is_ad': basic.get('is_ad', False),
                            'category_id': basic.get('catid', ''),
                        }
                        products.append(product)

        except Exception as e:
            logger.error(f"Error parsing product data: {e}")

        return products

    async def scrape_product_detail(self, product_id: str, shop_id: str) -> Optional[Dict[str, Any]]:
        """
        Scrape detailed product information

        Args:
            product_id: Shopee product ID
            shop_id: Shopee shop ID

        Returns:
            Product detail dict or None
        """
        try:
            url = f"https://shopee.co.id/product-{shop_id}-{product_id}"

            await self.page.goto(url, wait_until='networkidle', timeout=30000)
            await self.random_delay(2000, 4000)

            # Extract product details
            product_data = await self.page.evaluate('''() => {
                // Try to get from window data
                if (window.__INITIAL_STATE__ && window.__INITIAL_STATE__.product) {
                    return window.__INITIAL_STATE__.product;
                }
                return null;
            }''')

            if product_data:
                return self._parse_product_detail(product_data)

            return None

        except Exception as e:
            logger.error(f"Error scraping product detail: {e}")
            return None

    def _parse_product_detail(self, data: Dict) -> Dict[str, Any]:
        """
        Parse product detail data
        """
        # Implementation depends on actual Shopee API structure
        # This is a placeholder
        return {
            "description": data.get("description", ""),
            "variants": data.get("tier_variants", []),
            "stock": data.get("stock", 0),
            "metadata": data,
        }


async def scrape_with_retry(
    keyword: str,
    limit: int = 50,
    sort_by: str = "sales",
    max_attempts: int = None,
) -> Dict[str, Any]:
    """
    Scrape with retry logic

    Args:
        keyword: Search keyword
        limit: Maximum products to scrape
        sort_by: Sort option
        max_attempts: Maximum retry attempts

    Returns:
        Scraping result with success status
    """
    max_attempts = max_attempts or settings.CRAWLER_RETRY_ATTEMPTS
    last_error = None

    for attempt in range(1, max_attempts + 1):
        try:
            logger.info(f"Scraping attempt {attempt}/{max_attempts} for keyword: {keyword}")

            async with ShopeeCrawler() as crawler:
                result = await crawler.scrape_search_results(
                    keyword=keyword,
                    limit=limit,
                    sort_by=sort_by,
                )

                if result["success"]:
                    return result

                last_error = result.get("error", "Unknown error")

        except Exception as e:
            last_error = str(e)
            logger.error(f"Scraping attempt {attempt} failed: {e}")

        # Retry with delay
        if attempt < max_attempts:
            delay = settings.CRAWLER_RETRY_DELAY * attempt  # Exponential backoff
            logger.info(f"Retrying in {delay}ms...")
            await asyncio.sleep(delay / 1000)

    return {
        "success": False,
        "error": f"Failed after {max_attempts} attempts: {last_error}",
        "data": [],
    }
