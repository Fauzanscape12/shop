"""
Product Models
"""
from sqlalchemy import Column, String, Numeric, BigInteger, Integer, Float, DateTime, Boolean, ForeignKey, Index, Text, JSON
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from src.core.database import Base


class Product(Base):
    """
    Product model - represents a Shopee product
    """
    __tablename__ = "products"

    # Primary key
    id = Column(String(36), primary_key=True)

    # Shopee identifiers
    shopee_id = Column(String(100), unique=True, nullable=False, index=True)
    shop_id = Column(String(36), ForeignKey("shops.id"), nullable=False, index=True)
    category_id = Column(String(36), ForeignKey("categories.id"), nullable=True, index=True)

    # Product details
    title = Column(String(500), nullable=False)
    slug = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)

    # Images
    images = Column(JSON, nullable=True)  # List of image URLs
    cover_image = Column(String(500), nullable=True)

    # Pricing
    price = Column(Numeric(12, 2), nullable=False, index=True)
    original_price = Column(Numeric(12, 2), nullable=True)
    discount = Column(Float, default=0.0)  # Percentage

    # Sales & Metrics
    sales_count = Column(BigInteger, default=0, index=True)  # Total historical sales
    monthly_sales = Column(BigInteger, default=0)
    weekly_sales = Column(BigInteger, default=0)

    # Rating & Reviews
    rating = Column(Float, default=0.0)
    review_count = Column(Integer, default=0)

    # Stock & Variants
    stock = Column(Integer, nullable=True)
    variants = Column(JSON, nullable=True)  # Product variants data

    # Trend Metrics (calculated fields)
    trend_score = Column(Float, default=0.0, index=True)  # Overall trend score
    sales_velocity = Column(Float, default=0.0)  # Daily sales change rate
    acceleration = Column(Float, default=0.0)  # Change in velocity

    # Ads Detection
    is_ad = Column(Boolean, default=False, index=True)  # Is sponsored product
    ad_keywords = Column(JSON, nullable=True)  # Ads keywords

    # Timestamps
    first_seen_at = Column(DateTime(timezone=True), server_default=func.now())
    last_updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    last_synced_at = Column(DateTime(timezone=True), nullable=True)

    # Metadata
    keywords = Column(JSON, nullable=True)  # Search keywords for this product
    extra_data = Column(JSON, nullable=True)  # Additional metadata

    # Relationships
    shop = relationship("Shop", back_populates="products")
    category = relationship("Category", back_populates="products")
    sales_history = relationship("SalesHistory", back_populates="product", cascade="all, delete-orphan")

    # Indexes
    __table_args__ = (
        Index('ix_products_trend_score_desc', 'trend_score', postgresql_using='btree'),
        Index('ix_products_sales_velocity_desc', 'sales_velocity', postgresql_using='btree'),
        Index('ix_products_monthly_sales_desc', 'monthly_sales', postgresql_using='btree'),
    )

    def __repr__(self):
        return f"<Product(id={self.id}, title={self.title[:50]}, price={self.price})>"


class Shop(Base):
    """
    Shop model - represents a Shopee shop
    """
    __tablename__ = "shops"

    # Primary key
    id = Column(String(36), primary_key=True)

    # Shopee identifiers
    shopee_id = Column(String(100), unique=True, nullable=False, index=True)
    username = Column(String(100), unique=True, nullable=True, index=True)

    # Shop details
    name = Column(String(255), nullable=False)
    slug = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)

    # Shop metrics
    total_products = Column(Integer, default=0)
    total_sales = Column(BigInteger, default=0)  # Estimated total sales across all products

    # Rating
    rating = Column(Float, default=0.0)
    response_rate = Column(Float, nullable=True)  # Chat response rate

    # Shop status
    is_verified = Column(Boolean, default=False)  # Verified by Shopee
    is_preferred = Column(Boolean, default=False)  # Preferred seller

    # Location
    location = Column(String(255), nullable=True)

    # Timestamps
    first_seen_at = Column(DateTime(timezone=True), server_default=func.now())
    last_updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    last_synced_at = Column(DateTime(timezone=True), nullable=True)

    # Relationships
    products = relationship("Product", back_populates="shop", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<Shop(id={self.id}, name={self.name}, products={self.total_products})>"


class Category(Base):
    """
    Category model - represents a Shopee product category
    """
    __tablename__ = "categories"

    # Primary key
    id = Column(String(36), primary_key=True)

    # Shopee identifiers
    shopee_id = Column(String(100), unique=True, nullable=False, index=True)
    parent_id = Column(String(36), ForeignKey("categories.id"), nullable=True, index=True)

    # Category details
    name = Column(String(255), nullable=False)
    slug = Column(String(255), nullable=False, index=True)
    description = Column(Text, nullable=True)

    # Category metrics
    total_products = Column(Integer, default=0)
    total_sales = Column(BigInteger, default=0)

    # Trend metrics
    avg_price = Column(Numeric(12, 2), nullable=True)
    trend_score = Column(Float, default=0.0)  # Category trend score

    # Timestamps
    first_seen_at = Column(DateTime(timezone=True), server_default=func.now())
    last_updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    # Relationships
    products = relationship("Product", back_populates="category")
    parent = relationship("Category", remote_side=[id], backref="children")

    def __repr__(self):
        return f"<Category(id={self.id}, name={self.name}, products={self.total_products})>"


class SalesHistory(Base):
    """
    Sales History model - time-series data for product sales tracking
    """
    __tablename__ = "sales_history"

    # Primary key
    id = Column(String(36), primary_key=True)

    # Foreign keys
    product_id = Column(String(36), ForeignKey("products.id"), nullable=False, index=True)

    # Snapshot data
    price = Column(Numeric(12, 2), nullable=False)
    sales_count = Column(BigInteger, nullable=False)  # Cumulative sales at this time
    rating = Column(Float, nullable=True)
    review_count = Column(Integer, nullable=True)

    # Calculated metrics
    sales_delta = Column(BigInteger, default=0)  # Change from previous snapshot
    sales_velocity = Column(Float, default=0.0)  # Sales change per day

    # Ads status at this time
    is_ad = Column(Boolean, default=False)

    # Timestamp
    recorded_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())

    # Relationships
    product = relationship("Product", back_populates="sales_history")

    # Indexes for time-series queries
    __table_args__ = (
        Index('ix_sales_history_product_recorded', 'product_id', 'recorded_at'),
        Index('ix_sales_history_recorded_at', 'recorded_at'),
    )

    def __repr__(self):
        return f"<SalesHistory(product_id={self.product_id}, sales={self.sales_count}, time={self.recorded_at})>"


class TrackedKeyword(Base):
    __tablename__ = "tracked_keywords"

    id = Column(Integer, primary_key=True, autoincrement=True)
    keyword = Column(String(500), nullable=False, unique=True, index=True)
    last_scraped_at = Column(DateTime(timezone=True), nullable=True)
    product_count = Column(Integer, default=0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    keyword_products = relationship("KeywordProduct", back_populates="keyword_ref", cascade="all, delete-orphan")


class KeywordProduct(Base):
    __tablename__ = "keyword_products"

    id = Column(Integer, primary_key=True, autoincrement=True)
    keyword_id = Column(Integer, ForeignKey("tracked_keywords.id"), nullable=False, index=True)
    product_id = Column(String(36), ForeignKey("products.id"), nullable=False, index=True)
    position = Column(Integer, nullable=True)
    is_ad = Column(Boolean, default=False)
    captured_at = Column(DateTime(timezone=True), server_default=func.now())

    keyword_ref = relationship("TrackedKeyword", back_populates="keyword_products")
    product = relationship("Product")

    __table_args__ = (
        Index('ix_keyword_products_kw_time', 'keyword_id', 'captured_at'),
    )


class TrackedShop(Base):
    __tablename__ = "tracked_shops"

    id = Column(Integer, primary_key=True, autoincrement=True)
    shopid = Column(BigInteger, nullable=False, unique=True, index=True)
    shop_name = Column(String(255), nullable=True)
    shop_location = Column(String(255), nullable=True)
    follower_count = Column(Integer, default=0)
    product_count = Column(Integer, default=0)
    rating = Column(Float, default=0.0)
    last_scraped_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class CrawlerJob(Base):
    """
    Crawler Job model - track crawler execution
    """
    __tablename__ = "crawler_jobs"

    # Primary key
    id = Column(String(36), primary_key=True)

    # Job details
    job_type = Column(String(50), nullable=False, index=True)  # category, keyword, shop, product
    job_target = Column(String(500), nullable=False)  # Target (category name, keyword, etc.)
    status = Column(String(50), default="pending", index=True)  # pending, running, completed, failed

    # Job parameters
    parameters = Column(JSON, nullable=True)  # Job parameters (limit, sort_by, etc.)

    # Results
    total_scraped = Column(Integer, default=0)
    total_saved = Column(Integer, default=0)
    failed_count = Column(Integer, default=0)

    # Error tracking
    error_message = Column(Text, nullable=True)
    stack_trace = Column(Text, nullable=True)

    # Timing
    started_at = Column(DateTime(timezone=True), nullable=True)
    completed_at = Column(DateTime(timezone=True), nullable=True)
    duration_seconds = Column(Integer, nullable=True)

    # Timestamp
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)

    def __repr__(self):
        return f"<CrawlerJob(id={self.id}, type={self.job_type}, status={self.status})>"
