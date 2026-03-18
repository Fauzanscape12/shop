"""
Create sample data for dashboard testing
"""

import asyncio
import sys
from datetime import datetime, timedelta
from pathlib import Path

# Add parent directory to path
sys.path.insert(0, str(Path(__file__).parent.parent))

from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from src.models.product import Product, SalesHistory, Shop, Category
from src.core.config import settings
import uuid

async def create_sample_data():
    """Create sample products with sales history"""

    # Create database connection
    database_url = (
        f"sqlite+aiosqlite:///./shopee_intelligence.db"
    )

    engine = create_async_engine(
        database_url,
        echo=False
    )

    async_session = sessionmaker(
        bind=engine,
        class_=AsyncSession,
        expire_on_commit=False
    )

    async with async_session() as db:
        try:
            # Check if sample shop already exists, create unique one
            import random
            shop_id = f"123456{random.randint(1000, 9999)}"

            # Create sample shop
            shop = Shop(
                id=str(uuid.uuid4()),
                shopee_id=shop_id,
                name="Toko Sample",
                slug="toko-sample",
                total_products=10,
                total_sales=50000,
                rating=4.8,
                is_verified=True,
                is_preferred=True,
                location="Jakarta"
            )
            db.add(shop)
            await db.flush()

            # Create sample category
            category_id = f"cat{random.randint(1000, 9999)}"
            category = Category(
                id=str(uuid.uuid4()),
                shopee_id=category_id,
                name="Electronics",
                slug="electronics",
                total_products=10,
                total_sales=50000
            )
            db.add(category)
            await db.flush()

            # Sample products data
            sample_products = [
                {
                    "title": "iPhone 15 Pro Max 256GB",
                    "price": 25000000,
                    "sales": 5000,
                    "rating": 4.9,
                    "trend": 85
                },
                {
                    "title": "Samsung Galaxy S24 Ultra",
                    "price": 22000000,
                    "sales": 3500,
                    "rating": 4.7,
                    "trend": 75
                },
                {
                    "title": "MacBook Pro M3 14 inch",
                    "price": 35000000,
                    "sales": 2000,
                    "rating": 4.8,
                    "trend": 90
                },
                {
                    "title": "AirPods Pro 2nd Gen",
                    "price": 4000000,
                    "sales": 8000,
                    "rating": 4.6,
                    "trend": 65
                },
                {
                    "title": "iPad Air M2",
                    "price": 12000000,
                    "sales": 1500,
                    "rating": 4.7,
                    "trend": 55
                },
                {
                    "title": "Sony WH-1000XM5 Headphones",
                    "price": 5500000,
                    "sales": 2500,
                    "rating": 4.8,
                    "trend": 70
                },
                {
                    "title": "GoPro Hero 12 Black",
                    "price": 6000000,
                    "sales": 800,
                    "rating": 4.5,
                    "trend": 45
                },
                {
                    "title": "DJI Mini 3 Pro Drone",
                    "price": 9000000,
                    "sales": 600,
                    "rating": 4.6,
                    "trend": 50
                },
                {
                    "title": "Nintendo Switch OLED",
                    "price": 5500000,
                    "sales": 4000,
                    "rating": 4.9,
                    "trend": 80
                },
                {
                    "title": "Logitech MX Master 3S",
                    "price": 1500000,
                    "sales": 3000,
                    "rating": 4.7,
                    "trend": 60
                },
                {
                    "title": "Samsung 990 Pro 2TB SSD",
                    "price": 3500000,
                    "sales": 1200,
                    "rating": 4.8,
                    "trend": 68
                },
                {
                    "title": "LG UltraGear 27 inch Monitor",
                    "price": 4500000,
                    "sales": 900,
                    "rating": 4.6,
                    "trend": 52
                }
            ]

            created_products = []

            for i, prod_data in enumerate(sample_products, 1):
                product = Product(
                    id=str(uuid.uuid4()),
                    shopee_id=f"prod{i}",
                    shop_id=shop.id,
                    category_id=category.id,
                    title=prod_data["title"],
                    slug=prod_data["title"].lower().replace(' ', '-')[:50],
                    price=prod_data["price"],
                    original_price=prod_data["price"] * 1.1,
                    discount=10.0,
                    sales_count=prod_data["sales"] * 5,  # Total sales
                    monthly_sales=prod_data["sales"],
                    weekly_sales=prod_data["sales"] // 4,
                    rating=prod_data["rating"],
                    review_count=int(prod_data["sales"] * 0.3),
                    trend_score=prod_data["trend"],
                    sales_velocity=100.0 + (prod_data["trend"] * 2),
                    acceleration=prod_data["trend"] / 10,
                    is_ad=False,
                    cover_image=f"https://placeholder.com/product{i}.jpg",
                    first_seen_at=datetime.now() - timedelta(days=90),
                    last_updated_at=datetime.now() - timedelta(hours=6),
                    last_synced_at=datetime.now() - timedelta(hours=6)
                )
                db.add(product)
                await db.flush()
                created_products.append(product)

                # Create sales history for each product (last 30 days)
                base_date = datetime.now() - timedelta(days=30)
                for day in range(30):
                    history_date = base_date + timedelta(days=day)

                    # Simulate sales trend (some random variation)
                    trend_factor = 1 + (prod_data["trend"] - 50) / 100
                    daily_sales = int((prod_data["sales"] / 30) * trend_factor * (0.8 + (day % 5) * 0.1))

                    history = SalesHistory(
                        id=str(uuid.uuid4()),
                        product_id=product.id,
                        price=prod_data["price"],
                        sales_count=daily_sales * (day + 1),
                        rating=prod_data["rating"],
                        review_count=int(daily_sales * (day + 1) * 0.3),
                        sales_delta=daily_sales,
                        sales_velocity=daily_sales / 24,
                        is_ad=False,
                        recorded_at=history_date
                    )
                    db.add(history)

            await db.commit()

            print(f"[OK] Created {len(created_products)} sample products")
            print(f"[OK] Created sales history for each product")
            print("\nSample Products:")
            for p in created_products:
                print(f"  - {p.title} (Rp {p.price:,}, Rating: {p.rating}, Trend: {p.trend_score})")

        except Exception as e:
            print(f"[ERROR] Error creating sample data: {e}")
            await db.rollback()
            raise
        finally:
            await engine.dispose()

if __name__ == "__main__":
    asyncio.run(create_sample_data())
