"""
Data Processing Service
Normalize and save scraped data to database
"""
from typing import List, Dict, Any
from datetime import datetime
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from uuid import uuid4

from src.models.product import Product, Shop, Category, SalesHistory, CrawlerJob
from src.core.logger import logger


class DataProcessor:
    """
    Process and save scraped data
    """

    def __init__(self, db: AsyncSession):
        self.db = db

    async def save_products(
        self,
        products_data: List[Dict[str, Any]],
        crawler_job_id: str,
        keyword: str = None,
    ) -> List[Product]:
        """
        Save scraped products to database

        Args:
            products_data: List of product data from scraper
            crawler_job_id: Associated crawler job ID
            keyword: Search keyword (used as category)

        Returns:
            List of saved Product objects
        """
        saved_products = []

        for product_data in products_data:
            try:
                # Find or create shop
                shop = await self._get_or_create_shop(product_data)

                # Find or create category
                category = await self._get_or_create_category(product_data, keyword)

                # Check if product exists
                existing_product = await self.db.execute(
                    select(Product).filter(Product.shopee_id == product_data['shopee_id'])
                )
                product = existing_product.scalar_one_or_none()

                if product:
                    # Update existing product
                    await self._update_product(product, product_data, shop, category)
                else:
                    # Create new product
                    product = await self._create_product(product_data, shop, category)

                # Create sales history snapshot
                await self._create_sales_history(product, product_data)

                saved_products.append(product)

            except Exception as e:
                logger.error(f"Error saving product {product_data.get('shopee_id')}: {e}")
                continue

        # Commit all changes
        await self.db.commit()

        logger.info(f"Saved {len(saved_products)} products to database")
        return saved_products

    async def _get_or_create_shop(self, product_data: Dict[str, Any]) -> Shop:
        """Find or create shop"""
        shop_shopee_id = str(product_data.get('shop_id', ''))

        result = await self.db.execute(
            select(Shop).filter(Shop.shopee_id == shop_shopee_id)
        )
        shop = result.scalar_one_or_none()

        if not shop:
            shop = Shop(
                id=str(uuid4()),
                shopee_id=shop_shopee_id,
                name=product_data.get('shop_name', 'Unknown Shop'),
                slug=product_data.get('shop_name', '').lower().replace(' ', '-')[:100],
                total_products=0,
                rating=0.0,
            )
            self.db.add(shop)
            await self.db.flush()

        return shop

    async def _get_or_create_category(
        self,
        product_data: Dict[str, Any],
        keyword: str = None,
    ) -> Category:
        """Find or create category"""
        # Use keyword as category for now
        category_name = keyword or product_data.get('category_id', 'General')

        result = await self.db.execute(
            select(Category).filter(Category.name.ilike(f"%{category_name}%"))
        )
        category = result.scalar_one_or_none()

        if not category:
            category = Category(
                id=str(uuid4()),
                shopee_id=str(product_data.get('category_id', '')),
                name=category_name.title(),
                slug=category_name.lower().replace(' ', '-'),
                total_products=0,
                total_sales=0,
            )
            self.db.add(category)
            await self.db.flush()

        return category

    async def _create_product(
        self,
        product_data: Dict[str, Any],
        shop: Shop,
        category: Category,
    ) -> Product:
        """Create new product"""
        product = Product(
            id=str(uuid4()),
            shopee_id=product_data['shopee_id'],
            shop_id=shop.id,
            category_id=category.id,
            title=product_data['title'],
            slug=product_data['title'].lower().replace(' ', '-')[:100],
            description=product_data.get('description', ''),
            images=product_data.get('images', []),
            cover_image=product_data.get('cover_image', ''),
            price=product_data['price'],
            original_price=product_data.get('original_price', product_data['price']),
            discount=product_data.get('discount', 0),
            sales_count=product_data.get('sales_count', 0),
            monthly_sales=product_data.get('sales_count', 0),
            weekly_sales=product_data.get('sales_count', 0),
            rating=product_data.get('rating', 0.0),
            review_count=product_data.get('review_count', 0),
            is_ad=product_data.get('is_ad', False),
            trend_score=0.0,
            sales_velocity=0.0,
            acceleration=0.0,
        )

        self.db.add(product)
        await self.db.flush()

        return product

    async def _update_product(
        self,
        product: Product,
        product_data: Dict[str, Any],
        shop: Shop,
        category: Category,
    ):
        """Update existing product"""
        # Store previous sales for velocity calculation
        previous_sales = product.sales_count

        # Update basic fields
        product.title = product_data['title']
        product.price = product_data['price']
        product.original_price = product_data.get('original_price', product_data['price'])
        product.discount = product_data.get('discount', 0)
        product.sales_count = product_data.get('sales_count', 0)
        product.monthly_sales = product_data.get('sales_count', 0)
        product.rating = product_data.get('rating', 0.0)
        product.review_count = product_data.get('review_count', 0)
        product.is_ad = product_data.get('is_ad', False)
        product.last_synced_at = datetime.now()

        # Calculate sales delta
        sales_delta = product.sales_count - previous_sales
        product.sales_velocity = sales_delta if sales_delta > 0 else 0.0

        await self.db.flush()

    async def _create_sales_history(
        self,
        product: Product,
        product_data: Dict[str, Any],
    ):
        """Create sales history snapshot"""
        # Get previous snapshot for delta calculation
        previous = await self.db.execute(
            select(SalesHistory)
            .filter(SalesHistory.product_id == product.id)
            .order_by(SalesHistory.recorded_at.desc())
            .limit(1)
        )
        previous_snapshot = previous.scalar_one_or_none()

        # Calculate sales delta
        previous_sales = previous_snapshot.sales_count if previous_snapshot else 0
        sales_delta = product_data.get('sales_count', 0) - previous_sales

        history = SalesHistory(
            id=str(uuid4()),
            product_id=product.id,
            price=product_data['price'],
            sales_count=product_data.get('sales_count', 0),
            rating=product_data.get('rating', 0.0),
            review_count=product_data.get('review_count', 0),
            sales_delta=sales_delta,
            sales_velocity=sales_delta if sales_delta > 0 else 0.0,
            is_ad=product_data.get('is_ad', False),
            recorded_at=datetime.now(),
        )

        self.db.add(history)

    async def create_crawler_job(
        self,
        job_type: str,
        job_target: str,
        parameters: Dict[str, Any] = None,
    ) -> CrawlerJob:
        """Create new crawler job"""
        job = CrawlerJob(
            id=str(uuid4()),
            job_type=job_type,
            job_target=job_target,
            status="pending",
            parameters=parameters,
        )

        self.db.add(job)
        await self.db.commit()
        await self.db.refresh(job)

        return job

    async def update_crawler_job(
        self,
        job_id: str,
        status: str = None,
        total_scraped: int = None,
        total_saved: int = None,
        failed_count: int = None,
        error_message: str = None,
        started_at: datetime = None,
    ):
        """Update crawler job status"""
        result = await self.db.execute(
            select(CrawlerJob).filter(CrawlerJob.id == job_id)
        )
        job = result.scalar_one_or_none()

        if job:
            if status:
                job.status = status

            if started_at:
                job.started_at = started_at

            if total_scraped is not None:
                job.total_scraped = total_scraped

            if total_saved is not None:
                job.total_saved = total_saved

            if failed_count is not None:
                job.failed_count = failed_count

            if error_message:
                job.error_message = error_message

            if status == "completed":
                job.completed_at = datetime.now()
                if job.started_at:
                    duration = (job.completed_at - job.started_at).total_seconds()
                    job.duration_seconds = int(duration)

            await self.db.commit()
