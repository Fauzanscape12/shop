"""
Query Parameters for API endpoints
"""
from typing import Optional, List
from pydantic import BaseModel, Field
from enum import Enum


class SortBy(str, Enum):
    """Sort options for products"""
    SALES = "sales"
    VELOCITY = "velocity"
    TREND_SCORE = "trend_score"
    PRICE_ASC = "price_asc"
    PRICE_DESC = "price_desc"
    RATING = "rating"
    LATEST = "latest"


class ProductFilter(BaseModel):
    """Product filter parameters"""
    category_id: Optional[str] = None
    shop_id: Optional[str] = None
    min_price: Optional[float] = Field(None, ge=0)
    max_price: Optional[float] = Field(None, ge=0)
    min_rating: Optional[float] = Field(None, ge=0, le=5)
    min_sales: Optional[int] = Field(None, ge=0)
    is_ad: Optional[bool] = None
    keyword: Optional[str] = None
    sort_by: SortBy = SortBy.TREND_SCORE
    page: int = Field(1, ge=1)
    page_size: int = Field(20, ge=1, le=100)


class CrawlerJobParams(BaseModel):
    """Crawler job parameters"""
    job_type: str = Field(..., description="Job type: category, keyword, shop, product")
    target: str = Field(..., description="Target: category name, keyword, shop ID, etc.")
    limit: int = Field(50, ge=1, le=200)
    sort_by: str = Field("sales", description="Sort by: sales, price_asc, price_desc, latest")
