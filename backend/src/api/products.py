"""
Products API Router
"""
from typing import Optional
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc, asc, or_, and_
from sqlalchemy.sql import Select
import math
from pydantic import BaseModel

from src.core.database import get_db
from src.models.product import Product, SalesHistory
from src.api.schemas import (
    ProductSchema,
    ProductListResponse,
    TrendingProductSchema,
)
from src.api.params import SortBy
from src.core.logger import logger
from sqlalchemy.sql import func as sql_func

router = APIRouter()


# Request/Response Schemas for Extension
class ProductAnalysisRequest(BaseModel):
    """Request schema for product analysis from extension"""
    shopee_id: str
    shop_id: str
    title: str
    price: float
    sales_count: int
    rating: float


@router.get("", response_model=ProductListResponse)
async def list_products(
    category_id: Optional[str] = Query(None),
    shop_id: Optional[str] = Query(None),
    min_price: Optional[float] = Query(None),
    max_price: Optional[float] = Query(None),
    min_rating: Optional[float] = Query(None),
    min_sales: Optional[int] = Query(None),
    is_ad: Optional[bool] = Query(None),
    keyword: Optional[str] = Query(None),
    sort_by: SortBy = Query(SortBy.TREND_SCORE),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """
    List products with filters and sorting
    """
    try:
        # Build query
        query = select(Product)

        # Apply filters
        if category_id:
            query = query.filter(Product.category_id == category_id)

        if shop_id:
            query = query.filter(Product.shop_id == shop_id)

        if min_price is not None:
            query = query.filter(Product.price >= min_price)

        if max_price is not None:
            query = query.filter(Product.price <= max_price)

        if min_rating is not None:
            query = query.filter(Product.rating >= min_rating)

        if min_sales is not None:
            query = query.filter(Product.sales_count >= min_sales)

        if is_ad is not None:
            query = query.filter(Product.is_ad == is_ad)

        if keyword:
            query = query.filter(
                or_(
                    Product.title.ilike(f"%{keyword}%"),
                    Product.description.ilike(f"%{keyword}%"),
                )
            )

        # Apply sorting
        if sort_by == SortBy.SALES:
            query = query.order_by(desc(Product.monthly_sales))
        elif sort_by == SortBy.VELOCITY:
            query = query.order_by(desc(Product.sales_velocity))
        elif sort_by == SortBy.TREND_SCORE:
            query = query.order_by(desc(Product.trend_score))
        elif sort_by == SortBy.PRICE_ASC:
            query = query.order_by(asc(Product.price))
        elif sort_by == SortBy.PRICE_DESC:
            query = query.order_by(desc(Product.price))
        elif sort_by == SortBy.RATING:
            query = query.order_by(desc(Product.rating))
        elif sort_by == SortBy.LATEST:
            query = query.order_by(desc(Product.first_seen_at))

        # Count total
        count_query = select(func.count()).select_from(query.subquery())
        total_result = await db.execute(count_query)
        total = total_result.scalar()

        # Apply pagination
        offset = (page - 1) * page_size
        query = query.offset(offset).limit(page_size)

        # Execute query
        result = await db.execute(query)
        products = result.scalars().all()

        return ProductListResponse(
            success=True,
            data=[ProductSchema.model_validate(p) for p in products],
            total=total,
            page=page,
            page_size=page_size,
        )

    except Exception as e:
        logger.error(f"Error listing products: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to list products: {str(e)}"
        )


@router.get("/trending", response_model=list[TrendingProductSchema])
async def get_trending_products(
    limit: int = Query(20, ge=1, le=100),
    category_id: Optional[str] = Query(None),
    min_velocity: Optional[float] = Query(None),
    db: AsyncSession = Depends(get_db),
):
    """
    Get trending products sorted by trend score
    """
    try:
        query = select(Product).filter(Product.trend_score > 0)

        if category_id:
            query = query.filter(Product.category_id == category_id)

        if min_velocity is not None:
            query = query.filter(Product.sales_velocity >= min_velocity)

        query = query.order_by(desc(Product.trend_score)).limit(limit)

        result = await db.execute(query)
        products = result.scalars().all()

        return [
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
            for p in products
        ]

    except Exception as e:
        logger.error(f"Error getting trending products: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get trending products: {str(e)}"
        )


@router.get("/{product_id}", response_model=ProductSchema)
async def get_product(product_id: str, db: AsyncSession = Depends(get_db)):
    """
    Get product by ID
    """
    try:
        result = await db.execute(select(Product).filter(Product.id == product_id))
        product = result.scalar_one_or_none()

        if not product:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Product {product_id} not found"
            )

        return ProductSchema.model_validate(product)

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting product: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get product: {str(e)}"
        )


@router.get("/{product_id}/history")
async def get_product_history(
    product_id: str,
    days: int = Query(30, ge=1, le=90),
    db: AsyncSession = Depends(get_db),
):
    """
    Get product sales history
    """
    try:
        # Verify product exists
        product_result = await db.execute(
            select(Product).filter(Product.id == product_id)
        )
        product = product_result.scalar_one_or_none()

        if not product:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Product {product_id} not found"
            )

        # Get sales history
        from datetime import datetime, timedelta

        cutoff_date = datetime.now() - timedelta(days=days)

        query = select(SalesHistory).filter(
            and_(
                SalesHistory.product_id == product_id,
                SalesHistory.recorded_at >= cutoff_date
            )
        ).order_by(SalesHistory.recorded_at.desc())

        result = await db.execute(query)
        history = result.scalars().all()

        return {
            "success": True,
            "data": [
                {
                    "price": float(h.price),
                    "sales_count": h.sales_count,
                    "sales_delta": h.sales_delta,
                    "sales_velocity": h.sales_velocity,
                    "rating": h.rating,
                    "recorded_at": h.recorded_at.isoformat(),
                }
                for h in history
            ],
            "total": len(history),
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting product history: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get product history: {str(e)}"
        )


@router.post("/analyze")
async def analyze_product(
    request: ProductAnalysisRequest,
    db: AsyncSession = Depends(get_db),
):
    """
    Analyze a product from extension - calculate trend score

    This endpoint:
    1. Check if product exists in database
    2. Calculate trend score based on historical data
    3. If new product, calculate initial score
    4. Return comprehensive analysis
    """
    try:
        # Check if product already exists
        result = await db.execute(
            select(Product).filter(Product.shopee_id == request.shopee_id)
        )
        product = result.scalar_one_or_none()

        if product:
            # Product exists - use historical data
            trend_score = float(product.trend_score)
            sales_velocity = float(product.sales_velocity)
            acceleration = float(product.acceleration)

            # Get recent sales history
            history_result = await db.execute(
                select(SalesHistory)
                .filter(SalesHistory.product_id == product.id)
                .order_by(desc(SalesHistory.recorded_at))
                .limit(7)
            )
            recent_history = history_result.scalars().all()

            # Calculate market position
            market_position = await _calculate_market_position(
                db, float(product.trend_score)
            )

        else:
            # New product - calculate initial score
            trend_score = _calculate_initial_trend_score(
                sales_count=request.sales_count,
                rating=request.rating,
                price=request.price
            )

            sales_velocity = 0.0  # No historical data yet
            acceleration = 0.0
            market_position = "New"
            recent_history = []

        # Generate recommendation
        recommendation = _get_recommendation(trend_score)

        # Generate insights
        insights = _generate_insights(
            trend_score=trend_score,
            sales_count=request.sales_count,
            rating=request.rating,
            price=request.price,
            has_history=len(recent_history) > 0
        )

        return {
            "success": True,
            "data": {
                "trendScore": trend_score,
                "salesVelocity": sales_velocity,
                "acceleration": acceleration,
                "recommendation": recommendation,
                "marketPosition": market_position,
                "insights": insights,
                "isNewProduct": product is None
            }
        }

    except Exception as e:
        logger.error(f"Error analyzing product: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to analyze product: {str(e)}"
        )


@router.post("/track")
async def track_product(
    request: ProductAnalysisRequest,
    db: AsyncSession = Depends(get_db),
):
    """
    Track a product from extension for monitoring

    This endpoint:
    1. Create or update product in database
    2. Create sales history snapshot
    3. Return updated trend score
    """
    try:
        from uuid import uuid4
        from datetime import datetime

        # Check if product exists
        result = await db.execute(
            select(Product).filter(Product.shopee_id == request.shopee_id)
        )
        product = result.scalar_one_or_none()

        if product:
            # Update existing product
            product.title = request.title
            product.price = request.price
            product.sales_count = request.sales_count
            product.rating = request.rating
            product.monthly_sales = request.sales_count
            product.weekly_sales = request.sales_count
            product.last_synced_at = datetime.now()

            logger.info(f"Updated tracked product: {request.shopee_id}")
        else:
            # Create new product
            from src.models.product import Shop, Category

            # Create placeholder shop
            shop = Shop(
                id=str(uuid4()),
                shopee_id=request.shop_id,
                name="Unknown Shop",
                slug="unknown-shop",
                total_products=1,
                rating=0.0
            )
            db.add(shop)
            await db.flush()

            # Create placeholder category
            category = Category(
                id=str(uuid4()),
                shopee_id="unknown",
                name="Uncategorized",
                slug="uncategorized",
                total_products=1,
                total_sales=request.sales_count
            )
            db.add(category)
            await db.flush()

            # Create product
            product = Product(
                id=str(uuid4()),
                shopee_id=request.shopee_id,
                shop_id=shop.id,
                category_id=category.id,
                title=request.title,
                slug=request.title.lower().replace(' ', '-')[:100],
                price=request.price,
                sales_count=request.sales_count,
                monthly_sales=request.sales_count,
                weekly_sales=request.sales_count,
                rating=request.rating,
                trend_score=_calculate_initial_trend_score(
                    request.sales_count, request.rating, request.price
                )
            )
            db.add(product)
            await db.flush()

            logger.info(f"Created new tracked product: {request.shopee_id}")

        # Create sales history snapshot
        history = SalesHistory(
            id=str(uuid4()),
            product_id=product.id,
            price=request.price,
            sales_count=request.sales_count,
            rating=request.rating,
            review_count=0,
            sales_delta=0,
            sales_velocity=0.0,
            is_ad=False,
            recorded_at=datetime.now()
        )
        db.add(history)

        await db.commit()

        return {
            "success": True,
            "message": "Product tracked successfully",
            "data": {
                "shopeeId": request.shopee_id,
                "trendScore": float(product.trend_score)
            }
        }

    except Exception as e:
        logger.error(f"Error tracking product: {e}")
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to track product: {str(e)}"
        )


# Helper functions
def _calculate_initial_trend_score(
    sales_count: int,
    rating: float,
    price: float
) -> float:
    """
    Calculate initial trend score for new product
    Based on: Sales (40%), Rating (30%), Price (20%), Base (10%)
    """
    score = 0

    # Sales score (40%)
    if sales_count > 10000:
        score += 40
    elif sales_count > 5000:
        score += 30
    elif sales_count > 1000:
        score += 20
    elif sales_count > 100:
        score += 10

    # Rating score (30%)
    if rating >= 4.8:
        score += 30
    elif rating >= 4.5:
        score += 25
    elif rating >= 4.0:
        score += 15
    elif rating >= 3.5:
        score += 5

    # Price category score (20%)
    # Mid-range products tend to perform better
    if 50000 <= price <= 300000:
        score += 20
    elif 20000 <= price <= 500000:
        score += 15
    elif price > 0:
        score += 5

    # Base score for being tracked (10%)
    score += 10

    return float(min(score, 100.0))


async def _calculate_market_position(
    db: AsyncSession,
    trend_score: float
) -> str:
    """
    Calculate market position based on trend score
    """
    # Count products with lower trend score
    result = await db.execute(
        select(func.count()).select_from(
            select(Product).filter(Product.trend_score < trend_score).subquery()
        )
    )
    lower_count = result.scalar() or 0

    # Count total products
    result = await db.execute(select(func.count()).select_from(Product))
    total_count = result.scalar() or 0

    if total_count == 0:
        return "New"

    percentile = (lower_count / total_count) * 100

    if percentile >= 90:
        return "Top 10%"
    elif percentile >= 75:
        return "Top 25%"
    elif percentile >= 50:
        return "Top 50%"
    elif percentile >= 25:
        return "Above Average"
    else:
        return "Average"


def _get_recommendation(trend_score: float) -> str:
    """
    Get recommendation based on trend score
    """
    if trend_score >= 70:
        return "buy"
    elif trend_score >= 40:
        return "watch"
    else:
        return "avoid"


def _generate_insights(
    trend_score: float,
    sales_count: int,
    rating: float,
    price: float,
    has_history: bool
) -> dict:
    """
    Generate insights about the product
    """
    insights = {
        "strengths": [],
        "weaknesses": [],
        "opportunities": [],
        "summary": ""
    }

    # Analyze strengths
    if sales_count > 5000:
        insights["strengths"].append("High sales volume indicates strong demand")
    if rating >= 4.7:
        insights["strengths"].append("Excellent customer satisfaction")
    if trend_score >= 70:
        insights["strengths"].append("Strong upward trend")

    # Analyze weaknesses
    if sales_count < 100:
        insights["weaknesses"].append("Low sales volume")
    if rating < 4.0:
        insights["weaknesses"].append("Below average rating")
    if trend_score < 30:
        insights["weaknesses"].append("Declining or stagnant trend")

    # Opportunities
    if not has_history:
        insights["opportunities"].append("Track over time to identify trends")
    if 50000 <= price <= 200000 and sales_count < 1000:
        insights["opportunities"].append("Competitive pricing in popular range")

    # Generate summary
    if trend_score >= 70:
        insights["summary"] = "This product shows strong performance with high demand and positive trends."
    elif trend_score >= 40:
        insights["summary"] = "This product has moderate performance. Monitor for trend changes."
    else:
        insights["summary"] = "This product shows weak performance. Proceed with caution."

    return insights
