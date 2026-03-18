"""
Product Tracking API Router
Manual sync and notification endpoints
"""

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional
from datetime import datetime

from src.core.database import get_db
from src.core.logger import logger
from src.services.sales_tracker import SalesTracker, run_sync_job

router = APIRouter()


@router.post("/sync")
async def manual_sync(
    hours_back: int = Query(24, ge=1, le=168, description="Hours to look back for changes"),
    notify_threshold: float = Query(20.0, ge=0, le=100, description="Percentage change threshold"),
    db: AsyncSession = Depends(get_db),
):
    """
    Manually trigger sync of all tracked products

    This will:
    1. Fetch all products with sales history
    2. Calculate new velocity and acceleration
    3. Update trend scores
    4. Detect significant changes
    5. Return results with notifications
    """
    try:
        tracker = SalesTracker(db)
        results = await tracker.sync_tracked_products(
            hours_back=hours_back,
            notify_threshold=notify_threshold
        )

        return {
            "success": True,
            "message": f"Sync completed: {results['updated']}/{results['total_products']} products updated",
            "data": {
                "total_products": results["total_products"],
                "updated": results["updated"],
                "significant_changes": results["significant_changes"],
                "errors": results["errors"],
                "synced_at": datetime.now().isoformat()
            }
        }

    except Exception as e:
        logger.error(f"Error in manual sync: {e}")
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to sync products: {str(e)}"
        )


@router.get("/notifications")
async def get_notifications(
    hours: int = Query(24, ge=1, le=168, description="Hours to look back"),
    unread_only: bool = Query(False, description="Only return unread notifications"),
    db: AsyncSession = Depends(get_db),
):
    """
    Get recent notifications for significant product changes

    Returns:
    - Hot product alerts (trend score >= 70)
    - Acceleration spikes (> 5)
    - Declining sales (velocity < -50)
    """
    try:
        tracker = SalesTracker(db)
        notifications = await tracker.get_notifications(hours=hours)

        return {
            "success": True,
            "data": notifications,
            "total": len(notifications)
        }

    except Exception as e:
        logger.error(f"Error getting notifications: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get notifications: {str(e)}"
        )


@router.get("/stats")
async def get_tracking_stats(
    db: AsyncSession = Depends(get_db),
):
    """
    Get statistics about tracked products
    """
    try:
        from sqlalchemy import func, select
        from src.models.product import Product, SalesHistory

        # Total tracked products (with sales history)
        tracked_result = await db.execute(
            select(func.count(func.distinct(SalesHistory.product_id)))
        )
        total_tracked = tracked_result.scalar() or 0

        # Products updated in last 24 hours
        from datetime import timedelta
        cutoff = datetime.now() - timedelta(hours=24)

        recent_sync_result = await db.execute(
            select(func.count())
            .select_from(Product)
            .filter(Product.last_updated_at >= cutoff)
        )
        recent_syncs = recent_sync_result.scalar() or 0

        # Hot products (trend score >= 70)
        hot_products_result = await db.execute(
            select(func.count())
            .select_from(Product)
            .filter(Product.trend_score >= 70)
        )
        hot_products = hot_products_result.scalar() or 0

        # Declining products (velocity < -50)
        declining_result = await db.execute(
            select(func.count())
            .select_from(Product)
            .filter(Product.sales_velocity < -50)
        )
        declining = declining_result.scalar() or 0

        # Average trend score
        avg_score_result = await db.execute(
            select(func.avg(Product.trend_score))
        )
        avg_score = avg_score_result.scalar() or 0

        return {
            "success": True,
            "data": {
                "total_tracked": total_tracked,
                "recent_syncs_24h": recent_syncs,
                "hot_products": hot_products,
                "declining_products": declining,
                "avg_trend_score": float(avg_score),
                "last_checked": datetime.now().isoformat()
            }
        }

    except Exception as e:
        logger.error(f"Error getting tracking stats: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get tracking stats: {str(e)}"
        )


@router.post("/product/{product_id}/sync")
async def sync_single_product(
    product_id: str,
    db: AsyncSession = Depends(get_db),
):
    """
    Sync a single product immediately
    """
    try:
        from src.models.product import Product

        result = await db.execute(
            select(Product).filter(Product.id == product_id)
        )
        product = result.scalar_one_or_none()

        if not product:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Product {product_id} not found"
            )

        tracker = SalesTracker(db)

        # Get recent history
        from datetime import timedelta
        cutoff_date = datetime.now() - timedelta(days=7)

        history_result = await db.execute(
            select(SalesHistory)
            .filter(
                and_(
                    SalesHistory.product_id == product_id,
                    SalesHistory.recorded_at >= cutoff_date
                )
            )
            .order_by(SalesHistory.recorded_at.desc())
            .limit(10)
        )
        history_records = history_result.scalars().all()

        if len(history_records) < 2:
            return {
                "success": True,
                "message": "Insufficient history for sync",
                "data": {
                    "product_id": str(product.id),
                    "shopee_id": product.shopee_id,
                    "current_trend_score": float(product.trend_score),
                    "synced": False
                }
            }

        # Update metrics
        old_score = float(product.trend_score)
        new_velocity, new_acceleration = tracker._calculate_velocity_and_acceleration(
            list(history_records)
        )

        product.sales_velocity = new_velocity
        product.acceleration = new_acceleration
        product.trend_score = tracker._calculate_trend_score(
            product.monthly_sales,
            product.rating,
            product.price,
            new_velocity,
            new_acceleration
        )
        product.last_updated_at = datetime.now()

        await db.commit()

        score_change = float(product.trend_score) - old_score

        return {
            "success": True,
            "message": "Product synced successfully",
            "data": {
                "product_id": str(product.id),
                "shopee_id": product.shopee_id,
                "old_trend_score": old_score,
                "new_trend_score": float(product.trend_score),
                "score_change": score_change,
                "velocity": new_velocity,
                "acceleration": new_acceleration,
                "synced_at": datetime.now().isoformat()
            }
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error syncing single product: {e}")
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to sync product: {str(e)}"
        )
