"""
Crawler API Router
Supports 3 scraping methods:
1. API (fastest) - Direct Shopee API calls
2. Hybrid (recommended) - API + Playwright fallback
3. Playwright (fallback) - Headless browser scraping
"""
from typing import Optional, Literal
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks, Query
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.database import get_db
from src.services.crawler import ShopeeCrawler, DataProcessor
from src.services.crawler.shopee_api_client import HybridShopeeClient, search_via_api, search_hybrid
from src.api.schemas import SuccessResponse, CrawlerJobSchema
from src.core.logger import logger

router = APIRouter()


@router.post("/scrape")
async def trigger_scraping(
    keyword: str,
    limit: int = 50,
    sort_by: str = "sales",
    method: Literal["api", "hybrid", "playwright"] = Query(
        "hybrid",
        description="Scraping method: 'api' (fastest), 'hybrid' (recommended), 'playwright' (fallback)"
    ),
    background_tasks: BackgroundTasks = None,
    db: AsyncSession = Depends(get_db),
):
    """
    Trigger scraping for a keyword

    Methods:
    - **api**: Direct Shopee API calls (fastest, most accurate)
    - **hybrid**: API + Playwright fallback (recommended)
    - **playwright**: Headless browser (slowest, but most reliable)

    This will:
    1. Create a crawler job
    2. Scrape products from Shopee using selected method
    3. Save products to database
    4. Update trend scores
    """
    try:
        logger.info(f"[API] Starting scraping: keyword={keyword}, method={method}, limit={limit}")

        # Create crawler job
        processor = DataProcessor(db)
        job = await processor.create_crawler_job(
            job_type="keyword",
            job_target=keyword,
            parameters={"limit": limit, "sort_by": sort_by, "method": method},
        )

        # Update job status to running
        await processor.update_crawler_job(str(job.id), status="running")

        # Perform scraping based on method
        result = None

        if method == "api":
            # Method 1: Direct API (fastest)
            logger.info("[API] 🚀 Using direct API method")
            result = await search_via_api(keyword=keyword, limit=limit, sort_by=sort_by)

        elif method == "hybrid":
            # Method 2: Hybrid (recommended)
            logger.info("[API] 🔄 Using hybrid method (API + Playwright fallback)")
            result = await search_hybrid(keyword=keyword, limit=limit, sort_by=sort_by)

        elif method == "playwright":
            # Method 3: Playwright only (fallback)
            logger.info("[API] 🐢 Using Playwright method")
            from src.services.crawler import scrape_with_retry
            result = await scrape_with_retry(keyword=keyword, limit=limit, sort_by=sort_by)

        if result["success"]:
            # Save products
            products = await processor.save_products(
                products_data=result["data"],
                crawler_job_id=str(job.id),
                keyword=keyword,
            )

            # Update job status
            await processor.update_crawler_job(
                str(job.id),
                status="completed",
                total_scraped=len(result["data"]),
                total_saved=len(products),
            )

            return SuccessResponse(
                success=True,
                message=f"Successfully scraped {len(products)} products for keyword: {keyword} (method: {result.get('source', 'unknown')})",
                data={
                    "job_id": str(job.id),
                    "keyword": keyword,
                    "method": method,
                    "source": result.get("source", "unknown"),
                    "total_scraped": len(result["data"]),
                    "total_saved": len(products),
                },
            )
        else:
            # Update job status to failed
            await processor.update_crawler_job(
                str(job.id),
                status="failed",
                error_message=result.get("error", "Unknown error"),
            )

            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Scraping failed: {result.get('error', 'Unknown error')}"
            )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in scraping endpoint: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to trigger scraping: {str(e)}"
        )


@router.get("/jobs", response_model=list[CrawlerJobSchema])
async def list_crawler_jobs(
    status: Optional[str] = None,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
):
    """
    List crawler jobs
    """
    try:
        from src.models.product import CrawlerJob
        from sqlalchemy import select, desc

        query = select(CrawlerJob)

        if status:
            query = query.filter(CrawlerJob.status == status)

        query = query.order_by(desc(CrawlerJob.created_at)).limit(limit)

        result = await db.execute(query)
        jobs = result.scalars().all()

        return [CrawlerJobSchema.model_validate(job) for job in jobs]

    except Exception as e:
        logger.error(f"Error listing crawler jobs: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to list jobs: {str(e)}"
        )


@router.post("/search")
async def quick_search(
    keyword: str,
    limit: int = 50,
    sort_by: str = "sales",
    method: Literal["api", "hybrid", "playwright"] = Query(
        "api",
        description="Scraping method: 'api' (fastest), 'hybrid' (recommended), 'playwright' (fallback)"
    ),
):
    """
    Quick search WITHOUT saving to database

    Use this for:
    - Real-time search in dashboard
    - Testing scraping methods
    - One-off data retrieval

    For persistent storage, use /scrape endpoint
    """
    try:
        logger.info(f"[API] Quick search: keyword={keyword}, method={method}, limit={limit}")

        result = None

        if method == "api":
            result = await search_via_api(keyword=keyword, limit=limit, sort_by=sort_by)
        elif method == "hybrid":
            result = await search_hybrid(keyword=keyword, limit=limit, sort_by=sort_by)
        elif method == "playwright":
            from src.services.crawler import scrape_with_retry
            result = await scrape_with_retry(keyword=keyword, limit=limit, sort_by=sort_by)

        if result["success"]:
            return SuccessResponse(
                success=True,
                message=f"Found {len(result['data'])} products",
                data={
                    "keyword": keyword,
                    "method": method,
                    "source": result.get("source", "unknown"),
                    "total": len(result["data"]),
                    "products": result["data"],
                },
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Search failed: {result.get('error', 'Unknown error')}"
            )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in quick search: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Search failed: {str(e)}"
        )


@router.get("/jobs/{job_id}", response_model=CrawlerJobSchema)
async def get_crawler_job(job_id: str, db: AsyncSession = Depends(get_db)):
    """
    Get crawler job details
    """
    try:
        from src.models.product import CrawlerJob
        from sqlalchemy import select

        result = await db.execute(
            select(CrawlerJob).filter(CrawlerJob.id == job_id)
        )
        job = result.scalar_one_or_none()

        if not job:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Job {job_id} not found"
            )

        return CrawlerJobSchema.model_validate(job)

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting crawler job: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get job: {str(e)}"
        )


@router.post("/trends/update")
async def update_trend_scores(
    background_tasks: BackgroundTasks,
    limit: int = 1000,
    db: AsyncSession = Depends(get_db),
):
    """
    Trigger trend score calculation for all products
    """
    try:
        from src.services.analytics import TrendDetector

        detector = TrendDetector(db)

        async def update_trends():
            await detector.update_all_product_trends(limit=limit)

        # Run in background
        background_tasks.add_task(update_trends)

        return SuccessResponse(
            success=True,
            message=f"Trend score calculation started for up to {limit} products",
        )

    except Exception as e:
        logger.error(f"Error updating trends: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to update trends: {str(e)}"
        )
