"""
Sales Tracking Service
Background service for tracking and updating product sales data
"""

import asyncio
from datetime import datetime, timedelta
from typing import List, Dict, Any
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from sqlalchemy.sql import func

from src.models.product import Product, SalesHistory
from src.core.logger import logger


class SalesTracker:
    """
    Service for tracking product sales and updating trend scores
    """

    def __init__(self, db: AsyncSession):
        self.db = db

    async def sync_tracked_products(
        self,
        hours_back: int = 24,
        notify_threshold: float = 20.0
    ) -> Dict[str, Any]:
        """
        Sync all tracked products and calculate new metrics

        Args:
            hours_back: Hours to look back for changes
            notify_threshold: Percentage change threshold for notifications

        Returns:
            Dict with sync results
        """
        try:
            logger.info("Starting sync of tracked products...")

            # Get all products that have been tracked (have sales history)
            result = await self.db.execute(
                select(Product)
                .join(SalesHistory)
                .group_by(Product.id)
                .having(func.count(SalesHistory.id) > 0)
            )
            products = result.scalars().all()

            logger.info(f"Found {len(products)} tracked products to sync")

            sync_results = {
                "total_products": len(products),
                "updated": 0,
                "significant_changes": [],
                "errors": []
            }

            cutoff_date = datetime.now() - timedelta(hours=hours_back)

            for product in products:
                try:
                    # Get recent sales history
                    history_result = await self.db.execute(
                        select(SalesHistory)
                        .filter(
                            and_(
                                SalesHistory.product_id == product.id,
                                SalesHistory.recorded_at >= cutoff_date
                            )
                        )
                        .order_by(SalesHistory.recorded_at.desc())
                        .limit(10)
                    )
                    history_records = history_result.scalars().all()

                    if len(history_records) < 2:
                        logger.debug(f"Product {product.shopee_id} has insufficient history")
                        continue

                    # Calculate new metrics
                    new_velocity, new_acceleration = self._calculate_velocity_and_acceleration(
                        history_records
                    )

                    old_trend_score = float(product.trend_score)
                    old_velocity = float(product.sales_velocity)

                    # Update product metrics
                    product.sales_velocity = new_velocity
                    product.acceleration = new_acceleration

                    # Recalculate trend score
                    new_trend_score = self._calculate_trend_score(
                        product.monthly_sales,
                        product.rating,
                        product.price,
                        new_velocity,
                        new_acceleration
                    )
                    product.trend_score = new_trend_score
                    product.last_updated_at = datetime.now()

                    # Check for significant changes
                    score_change = abs(new_trend_score - old_trend_score)
                    if score_change >= notify_threshold:
                        sync_results["significant_changes"].append({
                            "product_id": str(product.id),
                            "shopee_id": product.shopee_id,
                            "title": product.title,
                            "old_score": old_trend_score,
                            "new_score": new_trend_score,
                            "change": new_trend_score - old_trend_score,
                            "velocity_change": new_velocity - old_velocity
                        })

                        logger.info(
                            f"Significant change detected for {product.shopee_id}: "
                            f"{old_trend_score:.1f} -> {new_trend_score:.1f}"
                        )

                    sync_results["updated"] += 1

                except Exception as e:
                    logger.error(f"Error syncing product {product.shopee_id}: {e}")
                    sync_results["errors"].append({
                        "product_id": str(product.id),
                        "shopee_id": product.shopee_id,
                        "error": str(e)
                    })

            # Commit all changes
            await self.db.commit()

            logger.info(
                f"Sync completed: {sync_results['updated']}/{sync_results['total_products']} updated, "
                f"{len(sync_results['significant_changes'])} significant changes"
            )

            return sync_results

        except Exception as e:
            logger.error(f"Error in sync_tracked_products: {e}")
            await self.db.rollback()
            raise

    def _calculate_velocity_and_acceleration(
        self,
        history_records: List[SalesHistory]
    ) -> tuple[float, float]:
        """
        Calculate sales velocity and acceleration from history

        Args:
            history_records: List of sales history records (ordered desc)

        Returns:
            Tuple of (velocity, acceleration)
        """
        if len(history_records) < 2:
            return 0.0, 0.0

        # Convert to list and reverse (oldest first)
        records = list(reversed(history_records))

        # Calculate velocity (average sales change per day)
        velocities = []
        for i in range(1, len(records)):
            days_diff = (records[i].recorded_at - records[i-1].recorded_at).days
            if days_diff > 0:
                sales_diff = records[i].sales_count - records[i-1].sales_count
                velocity = sales_diff / days_diff
                velocities.append(velocity)

        avg_velocity = sum(velocities) / len(velocities) if velocities else 0.0

        # Calculate acceleration (change in velocity)
        if len(velocities) >= 2:
            accelerations = []
            for i in range(1, len(velocities)):
                acc = velocities[i] - velocities[i-1]
                accelerations.append(acc)
            avg_acceleration = sum(accelerations) / len(accelerations)
        else:
            avg_acceleration = 0.0

        return avg_velocity, avg_acceleration

    def _calculate_trend_score(
        self,
        monthly_sales: int,
        rating: float,
        price: float,
        velocity: float,
        acceleration: float
    ) -> float:
        """
        Calculate trend score from multiple factors

        Args:
            monthly_sales: Monthly sales count
            rating: Product rating
            price: Product price
            velocity: Sales velocity
            acceleration: Sales acceleration

        Returns:
            Trend score (0-100)
        """
        score = 0

        # Sales score (30%)
        if monthly_sales > 10000:
            score += 30
        elif monthly_sales > 5000:
            score += 25
        elif monthly_sales > 1000:
            score += 20
        elif monthly_sales > 100:
            score += 10

        # Rating score (20%)
        if rating >= 4.8:
            score += 20
        elif rating >= 4.5:
            score += 15
        elif rating >= 4.0:
            score += 10
        elif rating >= 3.5:
            score += 5

        # Price category score (10%)
        if 50000 <= price <= 300000:
            score += 10
        elif 20000 <= price <= 500000:
            score += 7
        elif price > 0:
            score += 3

        # Velocity score (25%)
        # Normalize velocity: assume 100 sales/day is excellent
        normalized_velocity = min(abs(velocity) / 100, 1.0)
        score += normalized_velocity * 25

        # Acceleration score (15%)
        # Positive acceleration gets bonus
        if acceleration > 0:
            normalized_acceleration = min(acceleration / 10, 1.0)
            score += normalized_acceleration * 15
        elif acceleration < 0:
            # Negative acceleration reduces score
            normalized_acceleration = min(abs(acceleration) / 10, 1.0)
            score -= normalized_acceleration * 10

        return float(max(0, min(100, score)))

    async def get_notifications(
        self,
        hours: int = 24
    ) -> List[Dict[str, Any]]:
        """
        Get recent significant changes for notifications

        Args:
            hours: Hours to look back

        Returns:
            List of notifications
        """
        cutoff_date = datetime.now() - timedelta(hours=hours)

        # Get products with recent updates
        result = await self.db.execute(
            select(Product)
            .filter(Product.last_updated_at >= cutoff_date)
            .order_by(Product.last_updated_at.desc())
        )
        products = result.scalars().all()

        notifications = []
        for product in products:
            if product.trend_score >= 70:
                notifications.append({
                    "type": "hot_product",
                    "severity": "success",
                    "title": "🔥 Hot Product Alert!",
                    "message": f"{product.title} mencapai trend score {product.trend_score:.1f}",
                    "product_id": str(product.id),
                    "created_at": product.last_updated_at
                })
            elif product.acceleration > 5:
                notifications.append({
                    "type": "acceleration_spike",
                    "severity": "info",
                    "title": "📈 Acceleration Spike",
                    "message": f"{product.title} mengalami lonjakan acceleration",
                    "product_id": str(product.id),
                    "created_at": product.last_updated_at
                })
            elif product.sales_velocity < -50:
                notifications.append({
                    "type": "declining_sales",
                    "severity": "warning",
                    "title": "⚠️ Declining Sales",
                    "message": f"{product.title} mengalami penurunan signifikan",
                    "product_id": str(product.id),
                    "created_at": product.last_updated_at
                })

        return notifications


async def run_sync_job(db: AsyncSession) -> Dict[str, Any]:
    """
    Run sync job (can be called by scheduler or manually)
    """
    tracker = SalesTracker(db)
    return await tracker.sync_tracked_products()
