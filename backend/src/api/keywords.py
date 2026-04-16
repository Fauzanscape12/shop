from typing import Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, Query, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select, func, desc
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.database import get_db
from src.models.product import TrackedKeyword, KeywordProduct, Product
from src.services.shopee_mobile_client import ShopeeMobileClient
from src.core.logger import logger

router = APIRouter()
shopee_client = ShopeeMobileClient()


class TrackKeywordRequest(BaseModel):
    keyword: str


@router.get("/search")
async def search_keyword(
    q: str = Query(..., min_length=1),
    limit: int = Query(60, ge=1, le=100),
    sort_by: str = Query("relevancy"),
    db: AsyncSession = Depends(get_db),
):
    try:
        products = await shopee_client.search_products(
            keyword=q, limit=limit, sort_by=sort_by
        )
        return {"success": True, "keyword": q, "total": len(products), "products": products}
    except Exception as e:
        logger.error(f"[Keywords] Search error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/track")
async def track_keyword(
    request: TrackKeywordRequest,
    db: AsyncSession = Depends(get_db),
):
    try:
        existing = await db.execute(
            select(TrackedKeyword).where(TrackedKeyword.keyword == request.keyword)
        )
        kw = existing.scalar_one_or_none()
        if kw:
            return {"success": True, "message": "Already tracked", "id": kw.id}

        kw = TrackedKeyword(keyword=request.keyword)
        db.add(kw)
        await db.flush()
        await db.commit()

        return {"success": True, "message": "Keyword tracked", "id": kw.id}
    except Exception as e:
        await db.rollback()
        logger.error(f"[Keywords] Track error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/tracked")
async def list_tracked_keywords(db: AsyncSession = Depends(get_db)):
    try:
        result = await db.execute(
            select(TrackedKeyword).order_by(desc(TrackedKeyword.created_at))
        )
        keywords = result.scalars().all()
        return {
            "success": True,
            "data": [
                {
                    "id": kw.id,
                    "keyword": kw.keyword,
                    "product_count": kw.product_count,
                    "last_scraped_at": kw.last_scraped_at.isoformat() if kw.last_scraped_at else None,
                    "created_at": kw.created_at.isoformat() if kw.created_at else None,
                }
                for kw in keywords
            ],
        }
    except Exception as e:
        logger.error(f"[Keywords] List error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/track/{keyword_id}")
async def untrack_keyword(keyword_id: int, db: AsyncSession = Depends(get_db)):
    try:
        result = await db.execute(
            select(TrackedKeyword).where(TrackedKeyword.id == keyword_id)
        )
        kw = result.scalar_one_or_none()
        if not kw:
            raise HTTPException(status_code=404, detail="Keyword not found")
        await db.delete(kw)
        await db.commit()
        return {"success": True, "message": "Keyword untracked"}
    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{keyword_id}/history")
async def keyword_history(
    keyword_id: int,
    db: AsyncSession = Depends(get_db),
):
    try:
        kw_result = await db.execute(
            select(TrackedKeyword).where(TrackedKeyword.id == keyword_id)
        )
        kw = kw_result.scalar_one_or_none()
        if not kw:
            raise HTTPException(status_code=404, detail="Keyword not found")

        result = await db.execute(
            select(KeywordProduct)
            .where(KeywordProduct.keyword_id == keyword_id)
            .order_by(desc(KeywordProduct.captured_at))
            .limit(200)
        )
        entries = result.scalars().all()

        return {
            "success": True,
            "keyword": kw.keyword,
            "data": [
                {
                    "product_id": e.product_id,
                    "position": e.position,
                    "is_ad": e.is_ad,
                    "captured_at": e.captured_at.isoformat() if e.captured_at else None,
                }
                for e in entries
            ],
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"[Keywords] History error: {e}")
        raise HTTPException(status_code=500, detail=str(e))
