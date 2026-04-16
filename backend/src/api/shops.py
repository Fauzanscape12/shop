from fastapi import APIRouter, Depends, Query, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select, desc
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.database import get_db
from src.models.product import TrackedShop, Product, Shop
from src.services.shopee_mobile_client import ShopeeMobileClient
from src.core.logger import logger

router = APIRouter()
shopee_client = ShopeeMobileClient()


class TrackShopRequest(BaseModel):
    shopid: int
    shop_name: str = ""


@router.get("/{shopid}")
async def get_shop(shopid: int, db: AsyncSession = Depends(get_db)):
    try:
        # Try DB first
        result = await db.execute(
            select(Shop).where(Shop.shopee_id == str(shopid))
        )
        shop = result.scalar_one_or_none()

        # Get shop products from Shopee
        products = await shopee_client.get_shop_products(shopid, limit=30)

        total_revenue = sum(
            (p.get("price", 0) * p.get("historical_sold", 0)) for p in products
        )

        return {
            "success": True,
            "shop": {
                "shopid": shopid,
                "name": shop.name if shop else "",
                "location": shop.location if shop else "",
                "rating": shop.rating if shop else 0,
                "total_products": shop.total_products if shop else len(products),
            },
            "top_products": products[:10],
            "estimated_revenue": total_revenue,
            "product_count": len(products),
        }
    except Exception as e:
        logger.error(f"[Shops] Get shop error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{shopid}/products")
async def get_shop_products(
    shopid: int,
    sort: str = Query("sales"),
    limit: int = Query(100, ge=1, le=300),
    db: AsyncSession = Depends(get_db),
):
    try:
        all_products = []
        offset = 0
        batch_size = 30

        while len(all_products) < limit:
            batch = await shopee_client.get_shop_products(
                shopid, offset=offset, limit=batch_size
            )
            if not batch:
                break
            all_products.extend(batch)
            offset += batch_size
            if len(batch) < batch_size:
                break

        products = all_products[:limit]

        if sort == "sales":
            products.sort(key=lambda x: x.get("historical_sold", 0), reverse=True)
        elif sort == "price":
            products.sort(key=lambda x: x.get("price", 0))
        elif sort == "rating":
            products.sort(key=lambda x: x.get("rating", 0), reverse=True)

        return {"success": True, "shopid": shopid, "total": len(products), "products": products}
    except Exception as e:
        logger.error(f"[Shops] Products error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/track")
async def track_shop(request: TrackShopRequest, db: AsyncSession = Depends(get_db)):
    try:
        existing = await db.execute(
            select(TrackedShop).where(TrackedShop.shopid == request.shopid)
        )
        shop = existing.scalar_one_or_none()
        if shop:
            return {"success": True, "message": "Already tracked", "id": shop.id}

        shop = TrackedShop(
            shopid=request.shopid,
            shop_name=request.shop_name,
        )
        db.add(shop)
        await db.flush()
        await db.commit()

        return {"success": True, "message": "Shop tracked", "id": shop.id}
    except Exception as e:
        await db.rollback()
        logger.error(f"[Shops] Track error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/tracked/list")
async def list_tracked_shops(db: AsyncSession = Depends(get_db)):
    try:
        result = await db.execute(
            select(TrackedShop).order_by(desc(TrackedShop.created_at))
        )
        shops = result.scalars().all()
        return {
            "success": True,
            "data": [
                {
                    "id": s.id,
                    "shopid": s.shopid,
                    "shop_name": s.shop_name,
                    "shop_location": s.shop_location,
                    "product_count": s.product_count,
                    "rating": s.rating,
                    "last_scraped_at": s.last_scraped_at.isoformat() if s.last_scraped_at else None,
                }
                for s in shops
            ],
        }
    except Exception as e:
        logger.error(f"[Shops] List error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/track/{shop_id}")
async def untrack_shop(shop_id: int, db: AsyncSession = Depends(get_db)):
    try:
        result = await db.execute(
            select(TrackedShop).where(TrackedShop.id == shop_id)
        )
        shop = result.scalar_one_or_none()
        if not shop:
            raise HTTPException(status_code=404, detail="Shop not found")
        await db.delete(shop)
        await db.commit()
        return {"success": True, "message": "Shop untracked"}
    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        raise HTTPException(status_code=500, detail=str(e))
