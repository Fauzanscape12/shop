"""
Search Analytics API
Menerima dan menyimpan data analitik dari browser extension
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, text
from typing import List, Optional
from datetime import datetime, timedelta
import logging

from ..core.database import get_db
from ..models.product import Product, SalesHistory

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1/search-analytics", tags=["search-analytics"])


@router.post("/submit")
async def submit_search_analytics(
    payload: dict,
    db: AsyncSession = Depends(get_db)
):
    """
    Menerima data analitik dari extension dan menyimpannya ke database

    Payload:
    - keyword: Kata kunci pencarian
    - products: List produk yang ditemukan
    - summary: Summary metrics
    """
    try:
        keyword = payload.get("keyword", "")
        products_data = payload.get("products", [])
        summary = payload.get("summary", {})

        logger.info(f"Received search analytics for keyword: {keyword}")
        logger.info(f"Found {len(products_data)} products")

        # Simpan setiap produk ke database
        saved_products = []
        for product_data in products_data:
            try:
                # Check if product already exists
                result = await db.execute(
                    select(Product).where(Product.shopee_id == product_data.get("id", ""))
                )
                existing_product = result.scalar_one_or_none()

                if existing_product:
                    # Update existing product
                    existing_product.title = product_data.get("title", existing_product.title)
                    existing_product.price = product_data.get("price", existing_product.price)
                    existing_product.rating = product_data.get("rating", existing_product.rating)
                    existing_product.stock = product_data.get("sold", existing_product.stock)
                    existing_product.sales_count = product_data.get("sold", existing_product.sales_count)
                    existing_product.cover_image = product_data.get("image", existing_product.cover_image)
                    existing_product.updated_at = datetime.now()

                    saved_products.append(existing_product)
                else:
                    # Create new product
                    new_product = Product(
                        shopee_id=product_data.get("id", ""),
                        title=product_data.get("title", ""),
                        price=product_data.get("price", 0),
                        rating=product_data.get("rating", 0),
                        stock=product_data.get("sold", 0),
                        sales_count=product_data.get("sold", 0),
                        cover_image=product_data.get("image", ""),
                        category_id="",  # Will be updated later
                        shop_id="",  # Will be updated later
                        slug="",  # Generate from title
                    )

                    db.add(new_product)
                    await db.flush()
                    saved_products.append(new_product)

            except Exception as e:
                logger.error(f"Error saving product: {e}")
                continue

        # Commit all changes
        await db.commit()

        # Calculate and update trend scores
        for product in saved_products:
            # Calculate trend score
            product.trend_score = await calculate_trend_score(product, db)

            # Calculate velocity and acceleration
            await calculate_velocity_and_acceleration(product, db)

        await db.commit()

        return {
            "success": True,
            "message": f"Successfully saved {len(saved_products)} products",
            "keyword": keyword,
            "products_saved": len(saved_products),
            "summary": summary
        }

    except Exception as e:
        logger.error(f"Error submitting search analytics: {e}")
        await db.rollback()
        raise HTTPException(status_code=500, detail=str(e))


async def calculate_trend_score(product: Product, db: AsyncSession) -> float:
    """Hitung trend score berdasarkan berbagai faktor"""
    try:
        # Get recent sales history
        thirty_days_ago = datetime.now() - timedelta(days=30)
        result = await db.execute(
            select(SalesHistory)
            .where(SalesHistory.product_id == product.id)
            .where(SalesHistory.record_date >= thirty_days_ago)
            .order_by(SalesHistory.record_date.desc())
            .limit(30)
        )
        recent_sales = result.scalars().all()

        if not recent_sales:
            return 50.0  # Default score

        # Factors
        sales_score = min(product.sales_count / 100, 30)  # Max 30 points
        rating_score = product.rating * 4  # Max 20 points (5*4)
        price_score = 10 if product.price < 50000 else 5 if product.price < 500000 else 0

        # Velocity score
        total_recent_sales = sum(s.sales_count for s in recent_sales)
        velocity_score = min(total_recent_sales / 10, 25)  # Max 25 points

        # Acceleration bonus
        if len(recent_sales) >= 2:
            acceleration = recent_sales[0].sales_count - recent_sales[-1].sales_count
            acceleration_score = max(min(acceleration / 10, 15), -15)  # Between -15 and 15
        else:
            acceleration_score = 0

        trend_score = sales_score + rating_score + price_score + velocity_score + acceleration_score

        return max(0, min(100, trend_score))  # Clamp between 0 and 100

    except Exception as e:
        logger.error(f"Error calculating trend score: {e}")
        return 50.0


async def calculate_velocity_and_acceleration(product: Product, db: AsyncSession):
    """Hitung velocity dan acceleration produk"""
    try:
        thirty_days_ago = datetime.now() - timedelta(days=30)
        result = await db.execute(
            select(SalesHistory)
            .where(SalesHistory.product_id == product.id)
            .where(SalesHistory.record_date >= thirty_days_ago)
            .order_by(SalesHistory.record_date.asc())
        )
        recent_sales = result.scalars().all()

        if len(recent_sales) >= 2:
            # Calculate velocity (sales per day)
            total_sales = sum(s.sales_count for s in recent_sales)
            days = (recent_sales[-1].record_date - recent_sales[0].record_date).days or 1
            product.sales_velocity = total_sales / days

            # Calculate acceleration (change in velocity)
            mid_point = len(recent_sales) // 2
            first_half = recent_sales[:mid_point]
            second_half = recent_sales[mid_point:]

            if first_half and second_half:
                v1 = sum(s.sales_count for s in first_half) / len(first_half)
                v2 = sum(s.sales_count for s in second_half) / len(second_half)
                product.acceleration = v2 - v1
            else:
                product.acceleration = 0
        else:
            product.sales_velocity = 0
            product.acceleration = 0

    except Exception as e:
        logger.error(f"Error calculating velocity and acceleration: {e}")
        product.sales_velocity = 0
        product.acceleration = 0


@router.get("/trending")
async def get_trending_from_search(
    keyword: str,
    db: AsyncSession = Depends(get_db)
):
    """Get trending products for a keyword from tracked data"""
    try:
        result = await db.execute(
            select(Product)
            .where(Product.title.ilike(f"%{keyword}%"))
            .order_by(Product.trend_score.desc())
            .limit(20)
        )
        products = result.scalars().all()

        return {
            "success": True,
            "keyword": keyword,
            "products": [
                {
                    "id": p.id,
                    "shopee_id": p.shopee_id,
                    "title": p.title,
                    "price": float(p.price),
                    "rating": p.rating,
                    "sales_count": p.sales_count,
                    "trend_score": p.trend_score,
                    "sales_velocity": p.sales_velocity,
                    "acceleration": p.acceleration,
                    "cover_image": p.cover_image,
                }
                for p in products
            ]
        }

    except Exception as e:
        logger.error(f"Error getting trending products: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/stats")
async def get_search_stats(
    db: AsyncSession = Depends(get_db)
):
    """Get statistics about tracked search data"""
    try:
        # Total products
        result = await db.execute(select(func.count(Product.id)))
        total_products = result.scalar() or 0

        # Total sales
        result = await db.execute(
            select(func.sum(Product.sales_count))
        )
        total_sales = result.scalar() or 0

        # Total revenue
        result = await db.execute(
            select(func.sum(Product.price * Product.sales_count))
        )
        total_revenue = result.scalar() or 0

        # Average rating
        result = await db.execute(
            select(func.avg(Product.rating))
        )
        avg_rating = result.scalar() or 0

        # Top products
        result = await db.execute(
            select(Product)
            .order_by(Product.trend_score.desc())
            .limit(5)
        )
        top_products = result.scalars().all()

        return {
            "success": True,
            "stats": {
                "total_products": total_products,
                "total_sales": total_sales,
                "total_revenue": float(total_revenue),
                "avg_rating": float(avg_rating),
            },
            "top_products": [
                {
                    "id": p.id,
                    "title": p.title,
                    "trend_score": p.trend_score,
                    "sales_count": p.sales_count,
                }
                for p in top_products
            ]
        }

    except Exception as e:
        logger.error(f"Error getting search stats: {e}")
        raise HTTPException(status_code=500, detail=str(e))
