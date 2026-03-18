"""
Initialize database directly (without Alembic for SQLite)
"""
import asyncio
import sys
from pathlib import Path

# Add parent directory to path
sys.path.insert(0, str(Path(__file__).parent.parent))

from src.core.database import Base, engine
from src.models import Product, Shop, Category, SalesHistory, CrawlerJob
from loguru import logger


async def init_database():
    """Create all tables"""
    logger.info("Creating database tables...")

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    logger.success("Database tables created successfully!")
    logger.info(f"Database file: backend/shopee_intelligence.db")

    await engine.dispose()


if __name__ == "__main__":
    asyncio.run(init_database())
