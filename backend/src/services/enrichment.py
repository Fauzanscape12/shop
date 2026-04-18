import json
from datetime import datetime, timedelta, timezone
from typing import Dict, List, Any, Optional
from uuid import uuid4

from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession
from loguru import logger

from src.models.product import Product, SalesHistory, Shop
from src.core.redis import cache
from src.services.shopee_mobile_client import ShopeeMobileClient
from sqlalchemy.orm import selectinload

CACHE_MAX_AGE_HOURS = 6
shopee_client = ShopeeMobileClient()


async def enrich_from_db(
    items: List[Dict[str, int]], db: AsyncSession
) -> Dict[int, Dict[str, Any]]:
    """Return sold/rating data: Redis cache → DB → Shopee Mobile API fallback."""
    results: Dict[int, Dict[str, Any]] = {}
    uncached: List[Dict[str, int]] = []
    cutoff = datetime.now(timezone.utc) - timedelta(hours=CACHE_MAX_AGE_HOURS)

    for item in items:
        itemid = item["itemid"]

        # Try Redis — only use if it has actual sold data
        try:
            cached_val = await cache.get(f"enrich:{itemid}")
            if cached_val:
                cached_data = json.loads(cached_val)
                if (cached_data.get("sold", 0) > 0 or cached_data.get("historical_sold", 0) > 0):
                    results[itemid] = cached_data
                    continue
        except Exception:
            pass

        # Try DB
        product = await _find_product_with_shop(db, itemid)
        if not product:
            uncached.append(item)
            continue

        shop = product.shop if product.shop else None
        shop_location = (shop.location or '') if shop else ''
        is_verified = bool(shop.is_verified) if shop else False
        is_preferred = bool(shop.is_preferred) if shop else False

        snapshot = await _get_recent_snapshot(db, product.id, cutoff)
        sold_value = 0
        if snapshot and (snapshot.sales_count or 0) > 0:
            sold_value = snapshot.sales_count
        elif (product.sales_count or 0) > 0:
            sold_value = product.sales_count

        # If DB has no sold data, fall back to mobile API for exact data
        if sold_value == 0:
            uncached.append(item)
            continue

        if snapshot:
            enriched = {
                "sold": snapshot.sales_count or 0,
                "historical_sold": snapshot.sales_count or 0,
                "rating": float(snapshot.rating or 0),
                "stock": 0,
                "review_count": snapshot.review_count or 0,
                "price": float(snapshot.price) if snapshot.price else 0,
                "shop_location": shop_location,
                "is_official_shop": is_verified and is_preferred,
                "is_preferred_plus_seller": is_preferred,
                "shopee_verified": is_verified,
                "cached": True,
            }
        else:
            enriched = {
                "sold": product.sales_count or 0,
                "historical_sold": product.sales_count or 0,
                "rating": float(product.rating or 0),
                "stock": product.stock or 0,
                "review_count": product.review_count or 0,
                "price": float(product.price) if product.price else 0,
                "shop_location": shop_location,
                "is_official_shop": is_verified and is_preferred,
                "is_preferred_plus_seller": is_preferred,
                "shopee_verified": is_verified,
                "cached": True,
            }
        results[itemid] = enriched

        try:
            await cache.set(f"enrich:{itemid}", json.dumps(enriched), ttl=CACHE_MAX_AGE_HOURS * 3600)
        except Exception:
            pass

    # Fetch uncached products from Shopee Mobile API
    if uncached:
        logger.info(f"[Enrich] {len(uncached)} products not in cache, fetching from Shopee API")
        try:
            mobile_results = await shopee_client.get_items_batch(uncached, batch_size=5)
            if not mobile_results:
                logger.warning(f"[Enrich] Shopee API blocked (anti-fraud). {len(uncached)} items will be enriched browser-side.")
            for itemid, data in mobile_results.items():
                enriched = {
                    "sold": data.get("sold", 0),
                    "historical_sold": data.get("historical_sold", 0),
                    "rating": data.get("rating", 0),
                    "stock": data.get("stock", 0),
                    "review_count": data.get("review_count", 0) or data.get("cmt_count", 0),
                    "price": data.get("price", 0),
                    "shop_location": data.get("shop_location", ""),
                    "is_official_shop": data.get("is_ad", False),
                    "is_preferred_plus_seller": False,
                    "shopee_verified": False,
                    "cached": False,
                }
                results[itemid] = enriched

                try:
                    await cache.set(f"enrich:{itemid}", json.dumps(enriched), ttl=CACHE_MAX_AGE_HOURS * 3600)
                except Exception:
                    pass
        except Exception as e:
            logger.warning(f"[Enrich] Mobile API batch fetch error: {e}")

    return results


async def ingest_products(
    products: List[Dict[str, Any]], keyword: str, db: AsyncSession
) -> int:
    """
    Save products captured by extension (browser has full data including sold/rating).
    Returns count of saved/updated products.
    """
    saved = 0

    for data in products:
        itemid = data.get("itemid", 0)
        shopid = data.get("shopid", 0)
        if not itemid or not shopid:
            continue

        try:
            product = await _find_product(db, itemid)

            if not product:
                shop = await _get_or_create_shop(db, shopid, data)
                product = Product(
                    id=str(uuid4()),
                    shopee_id=str(itemid),
                    shop_id=shop.id,
                    title=data.get("name") or f"Product {itemid}",
                    slug=f"product-{itemid}",
                    price=data.get("price", 0),
                    sales_count=data.get("historical_sold", 0) or data.get("sold", 0),
                    monthly_sales=data.get("sold", 0),
                    rating=data.get("rating", 0),
                    review_count=data.get("review_count", 0),
                    stock=data.get("stock", 0),
                    is_ad=data.get("is_ad", False),
                )
                db.add(product)
                await db.flush()
            else:
                # Update existing product with fresh data
                new_sold = data.get("historical_sold", 0) or data.get("sold", 0)
                if new_sold > 0:
                    product.sales_count = new_sold
                    product.monthly_sales = data.get("sold", 0) or product.monthly_sales
                if data.get("rating", 0) > 0:
                    product.rating = data["rating"]
                if data.get("stock", 0) > 0:
                    product.stock = data["stock"]
                if data.get("review_count", 0) > 0:
                    product.review_count = data["review_count"]
                product.last_synced_at = datetime.now(timezone.utc)

            # Save snapshot
            current_sales = data.get("historical_sold", 0) or data.get("sold", 0)
            if current_sales > 0 or data.get("rating", 0) > 0:
                prev = await _get_latest_snapshot(db, product.id)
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
                    is_ad=data.get("is_ad", False),
                    recorded_at=datetime.now(timezone.utc),
                )
                db.add(snapshot)

            # Update shop seller type flags if available
            if hasattr(product, 'shop') and product.shop:
                shop = product.shop
            else:
                shop = await _find_shop_by_product(db, product.shop_id)
            if shop:
                if data.get("is_official_shop"):
                    shop.is_verified = True
                    shop.is_preferred = True
                elif data.get("is_preferred_plus_seller"):
                    shop.is_preferred = True
                elif data.get("shopee_verified"):
                    shop.is_verified = True
                if data.get("shop_location") and not shop.location:
                    shop.location = data["shop_location"]

            # Update Redis cache — only if we have actual sold data
            ingest_sold = data.get("historical_sold", 0) or data.get("sold", 0)
            if ingest_sold > 0:
                enriched = {
                    "sold": data.get("sold", 0),
                    "historical_sold": data.get("historical_sold", 0),
                    "rating": data.get("rating", 0),
                    "stock": data.get("stock", 0),
                    "review_count": data.get("review_count", 0),
                    "price": data.get("price", 0),
                    "shop_location": data.get("shop_location", ""),
                    "is_official_shop": data.get("is_official_shop", False),
                    "is_preferred_plus_seller": data.get("is_preferred_plus_seller", False),
                    "shopee_verified": data.get("shopee_verified", False),
                    "cached": True,
                }
                try:
                    await cache.set(f"enrich:{itemid}", json.dumps(enriched), ttl=CACHE_MAX_AGE_HOURS * 3600)
                except Exception:
                    pass

            saved += 1

        except Exception as e:
            logger.warning(f"[Ingest] Error saving product {itemid}: {e}")
            continue

    try:
        await db.commit()
    except Exception as e:
        logger.error(f"[Ingest] Commit error: {e}")
        await db.rollback()

    logger.info(f"[Ingest] Saved {saved}/{len(products)} products (keyword: {keyword})")
    return saved


async def _find_product(db: AsyncSession, itemid: int) -> Optional[Product]:
    result = await db.execute(
        select(Product).where(Product.shopee_id == str(itemid))
    )
    return result.scalar_one_or_none()


async def _find_product_with_shop(db: AsyncSession, itemid: int) -> Optional[Product]:
    result = await db.execute(
        select(Product)
        .options(selectinload(Product.shop))
        .where(Product.shopee_id == str(itemid))
    )
    return result.scalar_one_or_none()


async def _get_recent_snapshot(
    db: AsyncSession, product_id: str, cutoff: datetime
) -> Optional[SalesHistory]:
    result = await db.execute(
        select(SalesHistory)
        .where(and_(
            SalesHistory.product_id == product_id,
            SalesHistory.recorded_at >= cutoff,
        ))
        .order_by(SalesHistory.recorded_at.desc())
        .limit(1)
    )
    return result.scalar_one_or_none()


async def _get_latest_snapshot(
    db: AsyncSession, product_id: str
) -> Optional[SalesHistory]:
    result = await db.execute(
        select(SalesHistory)
        .where(SalesHistory.product_id == product_id)
        .order_by(SalesHistory.recorded_at.desc())
        .limit(1)
    )
    return result.scalar_one_or_none()


async def _find_shop_by_product(db: AsyncSession, shop_id: str) -> Optional[Shop]:
    result = await db.execute(
        select(Shop).where(Shop.id == shop_id)
    )
    return result.scalar_one_or_none()


async def _get_or_create_shop(
    db: AsyncSession, shopid: int, data: Dict[str, Any]
) -> Shop:
    result = await db.execute(
        select(Shop).where(Shop.shopee_id == str(shopid))
    )
    shop = result.scalar_one_or_none()
    if shop:
        return shop

    shop = Shop(
        id=str(uuid4()),
        shopee_id=str(shopid),
        name=data.get("shop_name") or f"Shop {shopid}",
        slug=f"shop-{shopid}",
        location=data.get("shop_location", ""),
    )
    db.add(shop)
    await db.flush()
    return shop
