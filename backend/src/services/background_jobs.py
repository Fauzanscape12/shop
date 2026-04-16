import asyncio
from datetime import datetime, timezone
from uuid import uuid4
from loguru import logger

from src.core.database import get_db_context
from src.models.product import Product, SalesHistory, TrackedKeyword, TrackedShop, KeywordProduct
from src.services.shopee_mobile_client import ShopeeMobileClient
from sqlalchemy import select, desc

shopee_client = ShopeeMobileClient()

# Intervals (seconds) — configurable via env in the future
PRODUCT_SYNC_INTERVAL = 6 * 3600     # 6 hours
KEYWORD_SYNC_INTERVAL = 12 * 3600    # 12 hours
SHOP_SYNC_INTERVAL = 24 * 3600       # 24 hours


async def sync_tracked_products():
    """Re-scrape all products that have snapshots, save new snapshot."""
    logger.info("[Jobs] Starting tracked products sync")
    async with get_db_context() as db:
        result = await db.execute(
            select(Product)
            .where(Product.last_synced_at.isnot(None))
            .order_by(Product.last_synced_at.asc())
            .limit(100)
        )
        products = result.scalars().all()

        for product in products:
            try:
                data = await shopee_client.get_item_detail(
                    int(product.shopee_id), int(product.shop_id) if product.shop_id else 0
                )
                if not data:
                    continue

                # Get previous snapshot
                prev_result = await db.execute(
                    select(SalesHistory)
                    .where(SalesHistory.product_id == product.id)
                    .order_by(desc(SalesHistory.recorded_at))
                    .limit(1)
                )
                prev = prev_result.scalar_one_or_none()

                current_sales = data.get("historical_sold", 0) or data.get("sold", 0)
                sales_delta = max(0, current_sales - (prev.sales_count if prev else 0))

                snapshot = SalesHistory(
                    id=str(uuid4()),
                    product_id=product.id,
                    price=data.get("price", 0),
                    sales_count=current_sales,
                    rating=data.get("rating", 0),
                    review_count=data.get("review_count", 0),
                    sales_delta=sales_delta,
                    sales_velocity=0.0,
                    recorded_at=datetime.now(timezone.utc),
                )
                db.add(snapshot)

                product.sales_count = current_sales
                product.rating = data.get("rating", 0) or product.rating
                product.stock = data.get("stock", 0)
                product.last_synced_at = datetime.now(timezone.utc)

            except Exception as e:
                logger.warning(f"[Jobs] Product sync error {product.shopee_id}: {e}")

        await db.commit()
    logger.info("[Jobs] Tracked products sync complete")


async def sync_tracked_keywords():
    """Re-scrape tracked keywords, update ranking positions."""
    logger.info("[Jobs] Starting keyword sync")
    async with get_db_context() as db:
        result = await db.execute(select(TrackedKeyword))
        keywords = result.scalars().all()

        for kw in keywords:
            try:
                products = await shopee_client.search_products(
                    keyword=kw.keyword, limit=50
                )
                kw.product_count = len(products)
                kw.last_scraped_at = datetime.now(timezone.utc)

                for idx, p in enumerate(products):
                    # Find or skip product in DB
                    prod_result = await db.execute(
                        select(Product).where(Product.shopee_id == str(p.get("itemid", 0)))
                    )
                    prod = prod_result.scalar_one_or_none()
                    if not prod:
                        continue

                    kp = KeywordProduct(
                        keyword_id=kw.id,
                        product_id=prod.id,
                        position=idx + 1,
                        is_ad=p.get("is_ad", False),
                        captured_at=datetime.now(timezone.utc),
                    )
                    db.add(kp)

            except Exception as e:
                logger.warning(f"[Jobs] Keyword sync error '{kw.keyword}': {e}")

        await db.commit()
    logger.info("[Jobs] Keyword sync complete")


async def sync_tracked_shops():
    """Re-scrape tracked shops, update product lists."""
    logger.info("[Jobs] Starting shop sync")
    async with get_db_context() as db:
        result = await db.execute(select(TrackedShop))
        shops = result.scalars().all()

        for shop in shops:
            try:
                products = await shopee_client.get_shop_products(shop.shopid, limit=30)
                shop.product_count = len(products)
                shop.last_scraped_at = datetime.now(timezone.utc)

                if products:
                    shop.shop_name = products[0].get("shop_name") or shop.shop_name
                    shop.shop_location = products[0].get("shop_location") or shop.shop_location

            except Exception as e:
                logger.warning(f"[Jobs] Shop sync error {shop.shopid}: {e}")

        await db.commit()
    logger.info("[Jobs] Shop sync complete")


async def run_background_scheduler():
    """Simple asyncio-based scheduler. Runs in a background task."""
    logger.info("[Jobs] Background scheduler started")

    product_last = 0.0
    keyword_last = 0.0
    shop_last = 0.0

    while True:
        try:
            now = asyncio.get_event_loop().time()

            if now - product_last >= PRODUCT_SYNC_INTERVAL:
                await sync_tracked_products()
                product_last = now

            if now - keyword_last >= KEYWORD_SYNC_INTERVAL:
                await sync_tracked_keywords()
                keyword_last = now

            if now - shop_last >= SHOP_SYNC_INTERVAL:
                await sync_tracked_shops()
                shop_last = now

        except Exception as e:
            logger.error(f"[Jobs] Scheduler error: {e}")

        await asyncio.sleep(300)  # Check every 5 minutes
