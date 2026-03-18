"""
API Response Schemas
"""
from typing import Optional, List, Any
from pydantic import BaseModel, Field
from datetime import datetime
from decimal import Decimal


class SuccessResponse(BaseModel):
    """Standard success response"""
    success: bool = True
    message: Optional[str] = None
    data: Optional[Any] = None


class ErrorResponse(BaseModel):
    """Standard error response"""
    success: bool = False
    error: str
    detail: Optional[Any] = None


class ProductSchema(BaseModel):
    """Product schema"""
    id: str
    shopee_id: str
    shop_id: str
    category_id: Optional[str]
    title: str
    slug: str
    description: Optional[str]
    images: Optional[List[str]]
    cover_image: Optional[str]
    price: Decimal
    original_price: Optional[Decimal]
    discount: float
    sales_count: int
    monthly_sales: int
    weekly_sales: int
    rating: float
    review_count: int
    trend_score: float
    sales_velocity: float
    acceleration: float
    is_ad: bool
    first_seen_at: datetime
    last_updated_at: datetime

    class Config:
        from_attributes = True


class ProductListResponse(BaseModel):
    """Product list response"""
    success: bool = True
    data: List[ProductSchema]
    total: int
    page: int
    page_size: int


class ShopSchema(BaseModel):
    """Shop schema"""
    id: str
    shopee_id: str
    username: Optional[str]
    name: str
    slug: str
    total_products: int
    total_sales: int
    rating: float
    is_verified: bool
    is_preferred: bool
    location: Optional[str]

    class Config:
        from_attributes = True


class CategorySchema(BaseModel):
    """Category schema"""
    id: str
    shopee_id: str
    parent_id: Optional[str]
    name: str
    slug: str
    total_products: int
    total_sales: int
    avg_price: Optional[Decimal]
    trend_score: float

    class Config:
        from_attributes = True


class TrendingProductSchema(BaseModel):
    """Trending product schema"""
    id: str
    title: str
    cover_image: Optional[str]
    price: Decimal
    sales_count: int
    rating: float
    trend_score: float
    sales_velocity: float
    acceleration: float


class MarketSnapshotSchema(BaseModel):
    """Market snapshot schema"""
    total_products: int
    total_shops: int
    total_categories: int
    total_market_value: Decimal
    avg_product_price: Decimal
    top_trending_products: List[TrendingProductSchema]
    top_categories: List[CategorySchema]


class CrawlerJobSchema(BaseModel):
    """Crawler job schema"""
    id: str
    job_type: str
    job_target: str
    status: str
    total_scraped: int
    total_saved: int
    created_at: datetime
    started_at: Optional[datetime]
    completed_at: Optional[datetime]

    class Config:
        from_attributes = True


class DashboardSummarySchema(BaseModel):
    """Dashboard summary schema - SHOPTIK style metrics"""
    total_items: int = Field(..., description="Total number of tracked products")
    total_sales: int = Field(..., description="Total sales across all products")
    total_revenue: Decimal = Field(..., description="Total revenue across all products")
    avg_monthly_revenue: Decimal = Field(..., description="Average monthly revenue")
    revenue_30days: Decimal = Field(..., description="Revenue in last 30 days")
    sales_trend: float = Field(..., description="Sales trend percentage")
    top_performing_products: List[TrendingProductSchema] = Field(default_factory=list, description="Top 5 performing products")


class DashboardProductSchema(BaseModel):
    """Extended product schema for dashboard list"""
    id: str
    shopee_id: str
    title: str
    cover_image: Optional[str]
    price: Decimal
    rating: float
    review_count: int
    monthly_sales: int
    total_sales: int
    monthly_revenue: Decimal
    total_revenue: Decimal
    stock: int = Field(default=1, description="Available stock")
    trend_percentage: float = Field(..., description="30-day sales trend percentage")
    created_at: datetime

    class Config:
        from_attributes = True
