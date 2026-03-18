"""
Trend Detection Service
Calculate trend scores and detect rising products
"""
from typing import List, Dict, Optional
from datetime import datetime, timedelta
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc
from scipy import stats
import numpy as np

from src.models.product import Product, SalesHistory
from src.core.logger import logger


class TrendDetector:
    """
    Calculate trend scores and detect trending products
    """

    def __init__(self, db: AsyncSession):
        self.db = db

    async def calculate_product_trend_score(self, product_id: str) -> float:
        """
        Calculate trend score for a product

        Trend score = (velocity * 0.4) + (growth_rate * 0.3) + (acceleration * 0.2) + (rating * 0.1)

        Args:
            product_id: Product ID

        Returns:
            Trend score (0-100+)
        """
        try:
            # Get sales history for the last 30 days
            cutoff_date = datetime.now() - timedelta(days=30)

            result = await self.db.execute(
                select(SalesHistory)
                .filter(
                    SalesHistory.product_id == product_id,
                    SalesHistory.recorded_at >= cutoff_date
                )
                .order_by(SalesHistory.recorded_at.asc())
            )
            history = result.scalars().all()

            if len(history) < 2:
                return 0.0

            # Extract data points
            sales = [h.sales_count for h in history]
            velocities = [h.sales_velocity for h in history]
            ratings = [h.rating or 0 for h in history]

            # 1. Sales velocity (average daily sales)
            avg_velocity = np.mean(velocities) if velocities else 0

            # 2. Growth rate (percentage change)
            if len(sales) >= 2 and sales[0] > 0:
                growth_rate = ((sales[-1] - sales[0]) / sales[0]) * 100
            else:
                growth_rate = 0

            # 3. Acceleration (change in velocity)
            if len(velocities) >= 2:
                acceleration = velocities[-1] - velocities[0]
            else:
                acceleration = 0

            # 4. Rating (normalized to 0-10)
            avg_rating = np.mean(ratings) if ratings else 0

            # Calculate composite score
            trend_score = (
                (avg_velocity * 0.4) +      # Current momentum
                (max(growth_rate, 0) * 0.3) +  # Growth
                (max(acceleration, 0) * 0.2) +  # Acceleration
                (avg_rating * 0.1)          # Quality signal
            )

            return float(trend_score)

        except Exception as e:
            logger.error(f"Error calculating trend score for product {product_id}: {e}")
            return 0.0

    async def calculate_linear_regression_trend(self, product_id: str) -> Dict[str, float]:
        """
        Calculate linear regression trend for a product

        Returns:
            Dict with slope (trend direction), r_value (correlation), and p_value (significance)
        """
        try:
            # Get sales history
            cutoff_date = datetime.now() - timedelta(days=30)

            result = await self.db.execute(
                select(SalesHistory)
                .filter(
                    SalesHistory.product_id == product_id,
                    SalesHistory.recorded_at >= cutoff_date
                )
                .order_by(SalesHistory.recorded_at.asc())
            )
            history = result.scalars().all()

            if len(history) < 3:
                return {"slope": 0.0, "r_value": 0.0, "p_value": 1.0, "trend_direction": "neutral"}

            # Extract data
            sales = [h.sales_count for h in history]
            x_values = list(range(len(sales)))

            # Calculate linear regression
            slope, intercept, r_value, p_value, std_err = stats.linregress(x_values, sales)

            # Determine trend direction
            if slope > 0.1:
                trend_direction = "up"
            elif slope < -0.1:
                trend_direction = "down"
            else:
                trend_direction = "neutral"

            return {
                "slope": float(slope),
                "r_value": float(r_value),
                "p_value": float(p_value),
                "trend_direction": trend_direction,
                "std_err": float(std_err),
            }

        except Exception as e:
            logger.error(f"Error calculating regression for product {product_id}: {e}")
            return {"slope": 0.0, "r_value": 0.0, "p_value": 1.0, "trend_direction": "neutral"}

    async def update_all_product_trends(self, limit: int = 1000):
        """
        Update trend scores for all products

        Args:
            limit: Maximum number of products to update
        """
        try:
            # Get products that were updated in the last 24 hours
            cutoff_date = datetime.now() - timedelta(days=1)

            result = await self.db.execute(
                select(Product)
                .filter(Product.last_synced_at >= cutoff_date)
                .limit(limit)
            )
            products = result.scalars().all()

            logger.info(f"Updating trend scores for {len(products)} products")

            for product in products:
                # Calculate trend score
                trend_score = await self.calculate_product_trend_score(str(product.id))

                # Calculate regression
                regression = await self.calculate_linear_regression_trend(str(product.id))

                # Update product
                product.trend_score = trend_score
                product.acceleration = regression.get("slope", 0.0)

            await self.db.commit()

            logger.success(f"Updated trend scores for {len(products)} products")

        except Exception as e:
            logger.error(f"Error updating product trends: {e}")
            await self.db.rollback()

    async def get_trending_products(
        self,
        category_id: Optional[str] = None,
        min_trend_score: float = 10.0,
        limit: int = 50,
    ) -> List[Product]:
        """
        Get trending products

        Args:
            category_id: Filter by category
            min_trend_score: Minimum trend score
            limit: Maximum number of products

        Returns:
            List of trending products
        """
        try:
            query = select(Product).filter(Product.trend_score >= min_trend_score)

            if category_id:
                query = query.filter(Product.category_id == category_id)

            query = query.order_by(desc(Product.trend_score)).limit(limit)

            result = await self.db.execute(query)
            products = result.scalars().all()

            return list(products)

        except Exception as e:
            logger.error(f"Error getting trending products: {e}")
            return []

    async def detect_rising_products(
        self,
        min_growth_rate: float = 50.0,  # 50% growth
        min_sales: int = 100,
        limit: int = 100,
    ) -> List[Product]:
        """
        Detect products with high growth rate but not yet saturated

        Args:
            min_growth_rate: Minimum growth rate percentage
            min_sales: Minimum monthly sales
            limit: Maximum products to return

        Returns:
            List of rising products
        """
        try:
            # Get products with good sales but not too high (avoid saturated)
            query = select(Product).filter(
                Product.monthly_sales >= min_sales,
                Product.monthly_sales <= 10000,  # Not too saturated
                Product.sales_velocity > 0,  # Still growing
            ).order_by(
                desc(Product.sales_velocity),
                desc(Product.acceleration),
            ).limit(limit)

            result = await self.db.execute(query)
            products = result.scalars().all()

            # Filter by growth rate
            rising_products = []
            for product in products:
                regression = await self.calculate_linear_regression_trend(str(product.id))

                # Calculate growth rate from slope
                if regression["slope"] > 0:
                    # Estimate growth rate from regression
                    growth_rate = (regression["slope"] / max(product.monthly_sales, 1)) * 100

                    if growth_rate >= min_growth_rate:
                        rising_products.append(product)

            return rising_products[:limit]

        except Exception as e:
            logger.error(f"Error detecting rising products: {e}")
            return []
