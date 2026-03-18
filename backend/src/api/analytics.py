"""
Analytics API Router
"""
from typing import List, Optional
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc, case, literal_column
from datetime import datetime, timedelta

from src.core.database import get_db
from src.models.product import Product, Shop, Category, SalesHistory
from src.api.schemas import MarketSnapshotSchema, TrendingProductSchema, CategorySchema
from src.core.logger import logger

router = APIRouter()


@router.get("/market-snapshot", response_model=MarketSnapshotSchema)
async def get_market_snapshot(
    days: int = Query(7, ge=1, le=30, description="Days to analyze"),
    db: AsyncSession = Depends(get_db),
):
    """
    Get market snapshot overview
    """
    try:
        # Get total counts
        total_products = await db.scalar(select(func.count()).select_from(Product))
        total_shops = await db.scalar(select(func.count()).select_from(Shop))
        total_categories = await db.scalar(select(func.count()).select_from(Category))

        # Get market value (price * monthly_sales)
        market_value_result = await db.execute(
            select(func.sum(Product.price * Product.monthly_sales))
        )
        total_market_value = market_value_result.scalar() or 0

        # Get average price
        avg_price_result = await db.execute(select(func.avg(Product.price)))
        avg_price = avg_price_result.scalar() or 0

        # Get top trending products
        trending_query = select(Product).filter(
            Product.trend_score > 0
        ).order_by(
            desc(Product.trend_score)
        ).limit(10)

        trending_result = await db.execute(trending_query)
        trending_products = trending_result.scalars().all()

        # Get top categories by trend score
        category_query = select(Category).filter(
            Category.trend_score > 0
        ).order_by(
            desc(Category.trend_score)
        ).limit(5)

        category_result = await db.execute(category_query)
        top_categories = category_result.scalars().all()

        return MarketSnapshotSchema(
            total_products=total_products or 0,
            total_shops=total_shops or 0,
            total_categories=total_categories or 0,
            total_market_value=float(total_market_value),
            avg_product_price=float(avg_price),
            top_trending_products=[
                TrendingProductSchema(
                    id=str(p.id),
                    title=p.title,
                    cover_image=p.cover_image,
                    price=p.price,
                    sales_count=p.monthly_sales,
                    rating=p.rating,
                    trend_score=p.trend_score,
                    sales_velocity=p.sales_velocity,
                    acceleration=p.acceleration,
                )
                for p in trending_products
            ],
            top_categories=[
                CategorySchema.model_validate(c) for c in top_categories
            ],
        )

    except Exception as e:
        logger.error(f"Error getting market snapshot: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get market snapshot: {str(e)}"
        )


@router.get("/categories/leaderboard")
async def get_category_leaderboard(
    limit: int = Query(20, ge=1, le=50),
    sort_by: str = Query("trend_score", description="Sort by: trend_score, total_sales, avg_price"),
    db: AsyncSession = Depends(get_db),
):
    """
    Get category leaderboard
    """
    try:
        query = select(Category).filter(Category.total_products > 0)

        if sort_by == "trend_score":
            query = query.order_by(desc(Category.trend_score))
        elif sort_by == "total_sales":
            query = query.order_by(desc(Category.total_sales))
        elif sort_by == "avg_price":
            query = query.order_by(desc(Category.avg_price))

        query = query.limit(limit)

        result = await db.execute(query)
        categories = result.scalars().all()

        return {
            "success": True,
            "data": [CategorySchema.model_validate(c) for c in categories],
            "total": len(categories),
        }

    except Exception as e:
        logger.error(f"Error getting category leaderboard: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get category leaderboard: {str(e)}"
        )


@router.get("/competitors/{shop_id}")
async def analyze_competitor(
    shop_id: str,
    db: AsyncSession = Depends(get_db),
):
    """
    Analyze competitor shop
    """
    try:
        # Get shop details
        shop_result = await db.execute(
            select(Shop).filter(Shop.id == shop_id)
        )
        shop = shop_result.scalar_one_or_none()

        if not shop:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Shop {shop_id} not found"
            )

        # Get shop's products
        products_result = await db.execute(
            select(Product)
            .filter(Product.shop_id == shop_id)
            .order_by(desc(Product.monthly_sales))
            .limit(20)
        )
        products = products_result.scalars().all()

        # Calculate metrics
        total_revenue = sum(float(p.price * p.monthly_sales) for p in products)
        avg_price = sum(float(p.price) for p in products) / len(products) if products else 0
        avg_rating = sum(p.rating for p in products) / len(products) if products else 0

        return {
            "success": True,
            "data": {
                "shop": {
                    "id": str(shop.id),
                    "name": shop.name,
                    "username": shop.username,
                    "total_products": shop.total_products,
                    "rating": shop.rating,
                    "is_verified": shop.is_verified,
                    "location": shop.location,
                },
                "metrics": {
                    "total_revenue": total_revenue,
                    "avg_price": avg_price,
                    "avg_rating": avg_rating,
                },
                "top_products": [
                    {
                        "id": str(p.id),
                        "title": p.title,
                        "price": float(p.price),
                        "monthly_sales": p.monthly_sales,
                        "rating": p.rating,
                        "trend_score": p.trend_score,
                    }
                    for p in products[:10]
                ],
            },
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error analyzing competitor: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to analyze competitor: {str(e)}"
        )


@router.get("/trending")
async def get_trending_products(
    min_trend_score: float = Query(10.0, ge=0, description="Minimum trend score"),
    limit: int = Query(50, ge=1, le=100),
    category_id: Optional[str] = Query(None, description="Filter by category"),
    db: AsyncSession = Depends(get_db),
):
    """
    Get trending products
    """
    try:
        from src.services.analytics.trend_detector import TrendDetector

        detector = TrendDetector(db)
        products = await detector.get_trending_products(
            category_id=category_id,
            min_trend_score=min_trend_score,
            limit=limit,
        )

        return {
            "success": True,
            "data": [
                {
                    "id": str(p.id),
                    "title": p.title,
                    "cover_image": p.cover_image,
                    "price": float(p.price),
                    "monthly_sales": p.monthly_sales,
                    "rating": p.rating,
                    "trend_score": p.trend_score,
                    "sales_velocity": p.sales_velocity,
                    "acceleration": p.acceleration,
                }
                for p in products
            ],
            "total": len(products),
        }

    except Exception as e:
        logger.error(f"Error getting trending products: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get trending products: {str(e)}"
        )


@router.get("/rising")
async def get_rising_products(
    min_growth_rate: float = Query(50.0, ge=0, description="Minimum growth rate %"),
    min_sales: int = Query(100, ge=0, description="Minimum monthly sales"),
    limit: int = Query(50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """
    Get rising star products (high growth, not yet saturated)
    """
    try:
        from src.services.analytics.trend_detector import TrendDetector

        detector = TrendDetector(db)
        products = await detector.detect_rising_products(
            min_growth_rate=min_growth_rate,
            min_sales=min_sales,
            limit=limit,
        )

        return {
            "success": True,
            "data": [
                {
                    "id": str(p.id),
                    "title": p.title,
                    "cover_image": p.cover_image,
                    "price": float(p.price),
                    "monthly_sales": p.monthly_sales,
                    "rating": p.rating,
                    "trend_score": p.trend_score,
                    "sales_velocity": p.sales_velocity,
                    "acceleration": p.acceleration,
                }
                for p in products
            ],
            "total": len(products),
        }

    except Exception as e:
        logger.error(f"Error getting rising products: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get rising products: {str(e)}"
        )


@router.get("/products/{product_id}/trend")
async def get_product_trend_analysis(
    product_id: str,
    db: AsyncSession = Depends(get_db),
):
    """
    Get detailed trend analysis for a product
    """
    try:
        from src.services.analytics.trend_detector import TrendDetector

        # Check if product exists
        result = await db.execute(
            select(Product).filter(Product.id == product_id)
        )
        product = result.scalar_one_or_none()

        if not product:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Product {product_id} not found"
            )

        detector = TrendDetector(db)

        # Get trend score
        trend_score = await detector.calculate_product_trend_score(product_id)

        # Get regression analysis
        regression = await detector.calculate_linear_regression_trend(product_id)

        # Get sales history
        history_result = await db.execute(
            select(SalesHistory)
            .filter(SalesHistory.product_id == product_id)
            .order_by(SalesHistory.recorded_at.desc())
            .limit(30)
        )
        history = history_result.scalars().all()

        return {
            "success": True,
            "data": {
                "product": {
                    "id": str(product.id),
                    "title": product.title,
                    "price": float(product.price),
                    "monthly_sales": product.monthly_sales,
                    "trend_score": trend_score,
                },
                "trend_analysis": {
                    "current_score": trend_score,
                    "trend_direction": regression.get("trend_direction"),
                    "slope": regression.get("slope"),
                    "correlation": regression.get("r_value"),
                    "significance": regression.get("p_value"),
                },
                "sales_history": [
                    {
                        "date": h.recorded_at.isoformat(),
                        "sales": h.sales_count,
                        "velocity": h.sales_velocity,
                    }
                    for h in reversed(list(history))
                ],
            },
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error analyzing product trend: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to analyze product trend: {str(e)}"
        )
