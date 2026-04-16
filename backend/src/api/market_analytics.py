from typing import Optional
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy import select, func, desc, and_
from sqlalchemy.ext.asyncio import AsyncSession
from decimal import Decimal

from src.core.database import get_db
from src.models.product import Product, SalesHistory, TrackedKeyword, TrackedShop
from src.services.shopee_mobile_client import ShopeeMobileClient
from src.core.logger import logger

router = APIRouter()
shopee_client = ShopeeMobileClient()


@router.get("/overview")
async def dashboard_overview(db: AsyncSession = Depends(get_db)):
    try:
        products_count = (await db.execute(select(func.count()).select_from(Product))).scalar() or 0
        keywords_count = (await db.execute(select(func.count()).select_from(TrackedKeyword))).scalar() or 0
        shops_count = (await db.execute(select(func.count()).select_from(TrackedShop))).scalar() or 0

        cutoff = datetime.now(timezone.utc) - timedelta(hours=24)
        recent_snapshots = (
            await db.execute(
                select(func.count()).select_from(SalesHistory).where(SalesHistory.recorded_at >= cutoff)
            )
        ).scalar() or 0

        return {
            "success": True,
            "data": {
                "tracked_products": products_count,
                "tracked_keywords": keywords_count,
                "tracked_shops": shops_count,
                "snapshots_24h": recent_snapshots,
            },
        }
    except Exception as e:
        logger.error(f"[Dashboard] Overview error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/market")
async def market_analysis(
    keyword: str = Query(..., min_length=1),
    db: AsyncSession = Depends(get_db),
):
    """Market analysis for a keyword — fetch from Shopee + calculate stats."""
    try:
        products = await shopee_client.search_products(keyword=keyword, limit=50, sort_by="relevancy")

        if not products:
            return {"success": True, "keyword": keyword, "data": None, "message": "No products found"}

        prices = [p["price"] for p in products if p.get("price", 0) > 0]
        sold_counts = [p.get("historical_sold", 0) or p.get("sold", 0) for p in products]
        ratings = [p["rating"] for p in products if p.get("rating", 0) > 0]
        ad_count = sum(1 for p in products if p.get("is_ad"))

        total_revenue = sum(
            p.get("price", 0) * (p.get("historical_sold", 0) or p.get("sold", 0))
            for p in products
        )

        # Price distribution buckets
        buckets = {"0-50k": 0, "50k-100k": 0, "100k-200k": 0, "200k-500k": 0, "500k+": 0}
        for price in prices:
            if price < 50000:
                buckets["0-50k"] += 1
            elif price < 100000:
                buckets["50k-100k"] += 1
            elif price < 200000:
                buckets["100k-200k"] += 1
            elif price < 500000:
                buckets["200k-500k"] += 1
            else:
                buckets["500k+"] += 1

        # Top sellers
        top_sellers = sorted(products, key=lambda x: x.get("historical_sold", 0) or x.get("sold", 0), reverse=True)[:10]

        return {
            "success": True,
            "keyword": keyword,
            "data": {
                "product_count": len(products),
                "avg_price": sum(prices) / len(prices) if prices else 0,
                "min_price": min(prices) if prices else 0,
                "max_price": max(prices) if prices else 0,
                "median_price": sorted(prices)[len(prices) // 2] if prices else 0,
                "avg_sold": sum(sold_counts) / len(sold_counts) if sold_counts else 0,
                "total_sold": sum(sold_counts),
                "avg_rating": sum(ratings) / len(ratings) if ratings else 0,
                "ad_count": ad_count,
                "ad_percentage": (ad_count / len(products) * 100) if products else 0,
                "estimated_market_size": total_revenue,
                "price_distribution": buckets,
                "top_sellers": top_sellers,
            },
        }
    except Exception as e:
        logger.error(f"[Analytics] Market analysis error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/trends")
async def trend_analysis(
    keyword: Optional[str] = Query(None),
    days: int = Query(30, ge=1, le=90),
    db: AsyncSession = Depends(get_db),
):
    """Trend data based on tracked product snapshots."""
    try:
        cutoff = datetime.now(timezone.utc) - timedelta(days=days)

        query = (
            select(SalesHistory)
            .where(SalesHistory.recorded_at >= cutoff)
            .order_by(SalesHistory.recorded_at.desc())
            .limit(500)
        )

        if keyword:
            query = query.join(Product, Product.id == SalesHistory.product_id).where(
                Product.title.ilike(f"%{keyword}%")
            )

        result = await db.execute(query)
        snapshots = result.scalars().all()

        # Group by date
        daily_data = {}
        for s in snapshots:
            day = s.recorded_at.strftime("%Y-%m-%d") if s.recorded_at else "unknown"
            if day not in daily_data:
                daily_data[day] = {"sales_delta": 0, "snapshot_count": 0, "avg_velocity": 0}
            daily_data[day]["sales_delta"] += s.sales_delta or 0
            daily_data[day]["snapshot_count"] += 1
            daily_data[day]["avg_velocity"] += s.sales_velocity or 0

        for day_data in daily_data.values():
            if day_data["snapshot_count"] > 0:
                day_data["avg_velocity"] /= day_data["snapshot_count"]

        return {
            "success": True,
            "days": days,
            "data": daily_data,
        }
    except Exception as e:
        logger.error(f"[Analytics] Trend error: {e}")
        raise HTTPException(status_code=500, detail=str(e))
