"""
Dashboard API Router - SHOPTIK Style Analytics
"""
from typing import Optional
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc, and_
from datetime import datetime, timedelta
from decimal import Decimal

from src.core.database import get_db
from src.models.product import Product, SalesHistory
from src.api.schemas import (
    DashboardSummarySchema,
    DashboardProductSchema,
    TrendingProductSchema,
)
from src.core.logger import logger

router = APIRouter()


@router.get("/summary", response_model=DashboardSummarySchema)
async def get_dashboard_summary(
    days: int = Query(30, ge=1, le=90, description="Number of days for trend calculation"),
    db: AsyncSession = Depends(get_db),
):
    """
    Get dashboard summary with SHOPTIK-style metrics

    Returns:
    - total_items: Total number of tracked products
    - total_sales: Total sales across all products
    - total_revenue: Total revenue across all products
    - avg_monthly_revenue: Average monthly revenue
    - revenue_30days: Revenue in last 30 days
    - sales_trend: Sales trend percentage vs previous period
    - top_performing_products: Top 5 products by trend score
    """
    try:
        # Get current period date range
        current_end = datetime.now()
        current_start = current_end - timedelta(days=days)

        # Get previous period date range (for trend calculation)
        previous_start = current_start - timedelta(days=days)
        previous_end = current_start

        # 1. Total Items (count of products)
        total_items_result = await db.execute(select(func.count()).select_from(Product))
        total_items = total_items_result.scalar() or 0

        # 2. Total Sales (aggregate monthly_sales from all products)
        total_sales_result = await db.execute(
            select(func.sum(Product.monthly_sales)).select_from(Product)
        )
        total_sales = total_sales_result.scalar() or 0

        # 3. Total Revenue (sum of price * monthly_sales)
        total_revenue_result = await db.execute(
            select(func.sum(Product.price * Product.monthly_sales)).select_from(Product)
        )
        total_revenue = total_revenue_result.scalar() or Decimal('0')

        # 4. Average Monthly Revenue
        if total_items > 0:
            avg_monthly_revenue = total_revenue / Decimal(str(total_items))
        else:
            avg_monthly_revenue = Decimal('0')

        # 5. Revenue 30 Days (from sales history)
        revenue_30days_result = await db.execute(
            select(func.sum(SalesHistory.price * SalesHistory.sales_delta))
            .filter(
                and_(
                    SalesHistory.recorded_at >= current_start,
                    SalesHistory.recorded_at <= current_end
                )
            )
        )
        revenue_30days = revenue_30days_result.scalar() or Decimal('0')

        # If no sales history, use current monthly revenue as fallback
        if revenue_30days == 0:
            revenue_30days = total_revenue

        # 6. Sales Trend Percentage (compare current vs previous period)
        # Get sales from previous period
        previous_revenue_result = await db.execute(
            select(func.sum(SalesHistory.price * SalesHistory.sales_delta))
            .filter(
                and_(
                    SalesHistory.recorded_at >= previous_start,
                    SalesHistory.recorded_at <= previous_end
                )
            )
        )
        previous_revenue = previous_revenue_result.scalar() or Decimal('0')

        # Calculate trend percentage
        if previous_revenue > 0:
            sales_trend = float(
                ((revenue_30days - previous_revenue) / previous_revenue) * 100
            )
        elif revenue_30days > 0:
            sales_trend = 100.0  # New products, assume 100% growth
        else:
            sales_trend = 0.0

        # 7. Top 5 Performing Products (by trend score)
        top_products_result = await db.execute(
            select(Product)
            .order_by(desc(Product.trend_score))
            .limit(5)
        )
        top_products = top_products_result.scalars().all()

        top_performing_products = [
            TrendingProductSchema(
                id=str(p.id),
                title=p.title,
                cover_image=p.cover_image,
                price=p.price,
                sales_count=p.monthly_sales,
                rating=p.rating,
                trend_score=float(p.trend_score),
                sales_velocity=float(p.sales_velocity),
                acceleration=float(p.acceleration),
            )
            for p in top_products
        ]

        return DashboardSummarySchema(
            total_items=total_items,
            total_sales=total_sales,
            total_revenue=total_revenue,
            avg_monthly_revenue=avg_monthly_revenue,
            revenue_30days=revenue_30days,
            sales_trend=sales_trend,
            top_performing_products=top_performing_products,
        )

    except Exception as e:
        logger.error(f"Error getting dashboard summary: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get dashboard summary: {str(e)}"
        )


@router.get("/products", response_model=dict)
async def get_dashboard_products(
    category_id: Optional[str] = Query(None),
    min_price: Optional[float] = Query(None),
    max_price: Optional[float] = Query(None),
    min_rating: Optional[float] = Query(None),
    min_sales: Optional[int] = Query(None),
    keyword: Optional[str] = Query(None),
    sort_by: str = Query("trend_score", description="Sort field: trend_score, sales, price, rating, latest"),
    sort_order: str = Query("desc", description="Sort order: asc, desc"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    days: int = Query(30, ge=1, le=90, description="Days for trend calculation"),
    db: AsyncSession = Depends(get_db),
):
    """
    Get products list for dashboard with SHOPTIK-style enhanced metrics

    Returns products with:
    - 30-day vs total sales/revenue comparison
    - Trend percentage (color-coded green/red)
    - Rating with review count
    - Created date
    - Stock information
    """
    try:
        # Build query
        query = select(Product)

        # Apply filters
        if category_id:
            query = query.filter(Product.category_id == category_id)

        if min_price is not None:
            query = query.filter(Product.price >= min_price)

        if max_price is not None:
            query = query.filter(Product.price <= max_price)

        if min_rating is not None:
            query = query.filter(Product.rating >= min_rating)

        if min_sales is not None:
            query = query.filter(Product.monthly_sales >= min_sales)

        if keyword:
            query = query.filter(
                Product.title.ilike(f"%{keyword}%")
            )

        # Count total
        count_query = select(func.count()).select_from(query.subquery())
        total_result = await db.execute(count_query)
        total = total_result.scalar()

        # Apply sorting
        sort_column = None
        if sort_by == "trend_score":
            sort_column = Product.trend_score
        elif sort_by == "sales":
            sort_column = Product.monthly_sales
        elif sort_by == "price":
            sort_column = Product.price
        elif sort_by == "rating":
            sort_column = Product.rating
        elif sort_by == "latest":
            sort_column = Product.first_seen_at
        else:
            sort_column = Product.trend_score

        if sort_order == "asc":
            query = query.order_by(sort_column.asc())
        else:
            query = query.order_by(sort_column.desc())

        # Apply pagination
        offset = (page - 1) * page_size
        query = query.offset(offset).limit(page_size)

        # Execute query
        result = await db.execute(query)
        products = result.scalars().all()

        # Get date range for trend calculation
        current_end = datetime.now()
        current_start = current_end - timedelta(days=days)

        # Enhance products with trend data
        enhanced_products = []
        for p in products:
            # Get sales history for trend calculation
            history_result = await db.execute(
                select(SalesHistory)
                .filter(
                    and_(
                        SalesHistory.product_id == p.id,
                        SalesHistory.recorded_at >= current_start
                    )
                )
                .order_by(SalesHistory.recorded_at.desc())
                .limit(2)
            )
            history_records = history_result.scalars().all()

            # Calculate trend percentage
            trend_percentage = 0.0
            if len(history_records) >= 2:
                current_sales = history_records[0].sales_count
                previous_sales = history_records[1].sales_count
                if previous_sales > 0:
                    trend_percentage = float(
                        ((current_sales - previous_sales) / previous_sales) * 100
                    )
            elif p.monthly_sales > 0:
                # If only one record or no history, estimate trend from acceleration
                trend_percentage = float(p.acceleration * 10)

            # Calculate revenues
            monthly_revenue = p.price * Decimal(str(p.monthly_sales))
            total_revenue = p.price * Decimal(str(p.sales_count))

            enhanced_products.append({
                "id": str(p.id),
                "shopee_id": p.shopee_id,
                "title": p.title,
                "cover_image": p.cover_image,
                "price": float(p.price),
                "rating": float(p.rating),
                "review_count": p.review_count,
                "monthly_sales": p.monthly_sales,
                "total_sales": p.sales_count,
                "monthly_revenue": float(monthly_revenue),
                "total_revenue": float(total_revenue),
                "stock": 1,  # Default to 1 as we don't track stock separately
                "trend_percentage": trend_percentage,
                "created_at": p.first_seen_at.isoformat() if p.first_seen_at else None,
            })

        return {
            "success": True,
            "data": enhanced_products,
            "total": total,
            "page": page,
            "page_size": page_size,
        }

    except Exception as e:
        logger.error(f"Error getting dashboard products: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get dashboard products: {str(e)}"
        )


@router.get("/categories")
async def get_categories(
    db: AsyncSession = Depends(get_db),
):
    """
    Get all categories for filter dropdown
    """
    try:
        from src.models.product import Category

        result = await db.execute(
            select(Category)
            .order_by(Category.name.asc())
        )
        categories = result.scalars().all()

        return {
            "success": True,
            "data": [
                {
                    "id": str(cat.id),
                    "name": cat.name,
                    "total_products": cat.total_products,
                }
                for cat in categories
            ]
        }

    except Exception as e:
        logger.error(f"Error getting categories: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get categories: {str(e)}"
        )


@router.get("/metrics/trends")
async def get_trend_metrics(
    product_id: str,
    days: int = Query(30, ge=1, le=90),
    db: AsyncSession = Depends(get_db),
):
    """
    Get detailed trend metrics for a specific product
    Includes historical data for chart visualization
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

        # Get historical data
        cutoff_date = datetime.now() - timedelta(days=days)

        history_result = await db.execute(
            select(SalesHistory)
            .filter(
                and_(
                    SalesHistory.product_id == product_id,
                    SalesHistory.recorded_at >= cutoff_date
                )
            )
            .order_by(SalesHistory.recorded_at.asc())
        )
        history = history_result.scalars().all()

        # Build chart data
        chart_data = {
            "labels": [h.recorded_at.strftime("%Y-%m-%d") for h in history],
            "sales": [h.sales_count for h in history],
            "revenue": [float(h.price * h.sales_count) for h in history],
            "velocity": [float(h.sales_velocity) for h in history],
        }

        # Calculate trend statistics
        if len(history) >= 2:
            first_sales = history[0].sales_count
            last_sales = history[-1].sales_count
            if first_sales > 0:
                overall_trend = float(((last_sales - first_sales) / first_sales) * 100)
            else:
                overall_trend = 0.0
        else:
            overall_trend = 0.0

        return {
            "success": True,
            "data": {
                "product_id": str(product.id),
                "title": product.title,
                "trend_score": float(product.trend_score),
                "overall_trend": overall_trend,
                "chart_data": chart_data,
                "current_metrics": {
                    "sales_velocity": float(product.sales_velocity),
                    "acceleration": float(product.acceleration),
                    "monthly_sales": product.monthly_sales,
                    "rating": float(product.rating),
                }
            }
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting trend metrics: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get trend metrics: {str(e)}"
        )
