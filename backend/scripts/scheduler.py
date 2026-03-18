"""
Background Scheduler for Product Tracking
Runs periodic sync jobs for tracked products
"""

import asyncio
import signal
import sys
from datetime import datetime
from pathlib import Path

# Add parent directory to path
sys.path.insert(0, str(Path(__file__).parent.parent))

from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from src.core.config import settings
from src.core.logger import logger
from src.services.sales_tracker import run_sync_job


class ProductTrackingScheduler:
    """
    Simple scheduler for periodic product tracking sync
    """

    def __init__(self, sync_interval_minutes: int = 60):
        """
        Initialize scheduler

        Args:
            sync_interval_minutes: Minutes between sync jobs (default: 60)
        """
        self.sync_interval_minutes = sync_interval_minutes
        self.running = False
        self.engine = None
        self.session_factory = None

    async def initialize(self):
        """Initialize database connection"""
        database_url = (
            f"postgresql+asyncpg://{settings.DB_USER}:{settings.DB_PASSWORD}"
            f"@{settings.DB_HOST}:{settings.DB_PORT}/{settings.DB_NAME}"
        )

        self.engine = create_async_engine(
            database_url,
            echo=settings.DEBUG,
            pool_pre_ping=True
        )

        self.session_factory = sessionmaker(
            bind=self.engine,
            class_=AsyncSession,
            expire_on_commit=False
        )

        logger.info("Scheduler initialized")

    async def cleanup(self):
        """Cleanup database connections"""
        if self.engine:
            await self.engine.dispose()
            logger.info("Scheduler cleaned up")

    async def run_sync_job(self):
        """Run a single sync job"""
        try:
            async with self.session_factory() as db:
                logger.info("Starting scheduled sync job...")

                results = await run_sync_job(db)

                logger.info(
                    f"Sync job completed: {results['updated']}/{results['total_products']} updated"
                )

                # Log significant changes
                if results['significant_changes']:
                    logger.info(f"Found {len(results['significant_changes'])} significant changes")
                    for change in results['significant_changes']:
                        logger.info(
                            f"  - {change['title']}: {change['old_score']:.1f} -> "
                            f"{change['new_score']:.1f} ({change['change']:+.1f})"
                        )

                # Log errors
                if results['errors']:
                    logger.error(f"Encountered {len(results['errors'])} errors")
                    for error in results['errors']:
                        logger.error(f"  - {error['shopee_id']}: {error['error']}")

        except Exception as e:
            logger.error(f"Error in sync job: {e}", exc_info=True)

    async def start(self):
        """Start the scheduler loop"""
        self.running = True
        logger.info(f"Scheduler started (sync every {self.sync_interval_minutes} minutes)")

        while self.running:
            try:
                await self.run_sync_job()

                # Wait for next interval
                await asyncio.sleep(self.sync_interval_minutes * 60)

            except Exception as e:
                logger.error(f"Error in scheduler loop: {e}")
                # Wait before retrying
                await asyncio.sleep(60)

    def stop(self):
        """Stop the scheduler"""
        logger.info("Stopping scheduler...")
        self.running = False


async def main():
    """Main entry point"""
    scheduler = ProductTrackingScheduler(sync_interval_minutes=60)

    # Setup signal handlers for graceful shutdown
    def signal_handler(signum, frame):
        logger.info(f"Received signal {signum}")
        scheduler.stop()

    signal.signal(signal.SIGINT, signal_handler)
    signal.signal(signal.SIGTERM, signal_handler)

    try:
        await scheduler.initialize()
        await scheduler.start()
    except Exception as e:
        logger.error(f"Fatal error: {e}", exc_info=True)
    finally:
        await scheduler.cleanup()


if __name__ == "__main__":
    asyncio.run(main())
