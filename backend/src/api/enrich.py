from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.database import get_db
from src.services.enrichment import enrich_from_db, ingest_products
from src.core.logger import logger

router = APIRouter()


# ── Enrich: return cached sold/rating from DB ───────────────────

class EnrichItem(BaseModel):
    itemid: int
    shopid: int


class EnrichRequest(BaseModel):
    items: List[EnrichItem]


@router.post("/enrich")
async def enrich(request: EnrichRequest, db: AsyncSession = Depends(get_db)):
    if len(request.items) > 100:
        raise HTTPException(status_code=400, detail="Max 100 items per request")

    try:
        items = [{"itemid": i.itemid, "shopid": i.shopid} for i in request.items]
        results = await enrich_from_db(items, db)
        return {"success": True, "results": {str(k): v for k, v in results.items()}}
    except Exception as e:
        logger.error(f"[Enrich] Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ── Ingest: extension sends captured products with full data ────

class IngestProduct(BaseModel):
    itemid: int
    shopid: int
    name: str = ""
    price: float = 0
    sold: int = 0
    historical_sold: int = 0
    stock: int = 0
    rating: float = 0
    review_count: int = 0
    shop_name: str = ""
    shop_location: str = ""
    is_ad: bool = False
    image: str = ""
    ctime: int = 0
    is_official_shop: bool = False
    is_preferred_plus_seller: bool = False
    shopee_verified: bool = False


class IngestRequest(BaseModel):
    products: List[IngestProduct]
    keyword: str = ""


@router.post("/ingest")
async def ingest(request: IngestRequest, db: AsyncSession = Depends(get_db)):
    """Extension sends captured products (from browser session) to backend for storage."""
    if len(request.products) > 200:
        raise HTTPException(status_code=400, detail="Max 200 products per request")

    try:
        products = [p.model_dump() for p in request.products]
        saved = await ingest_products(products, request.keyword, db)
        return {"success": True, "saved": saved, "total": len(products)}
    except Exception as e:
        logger.error(f"[Ingest] Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))
