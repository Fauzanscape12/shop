"""
Shopee Intelligence Platform - Main Application
"""
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from contextlib import asynccontextmanager
from sqlalchemy.exc import SQLAlchemyError

from src.core.config import settings
from src.core.logger import logger, setup_logging
from src.core.database import init_db, close_db
from src.core.redis import init_redis, close_redis

# Setup logging
setup_logging()

# Initialize Sentry (if DSN is configured)
try:
    import sentry_sdk
    from sentry_sdk.integrations.fastapi import FastApiIntegration

    if hasattr(settings, 'SENTRY_DSN') and settings.SENTRY_DSN:
        sentry_sdk.init(
            dsn=settings.SENTRY_DSN,
            integrations=[FastApiIntegration()],
            traces_sample_rate=1.0,
            environment=settings.ENVIRONMENT,
        )
except ImportError:
    logger.warning("Sentry not installed, skipping error tracking")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Lifespan context manager for startup and shutdown events
    """
    # Startup
    logger.info(f"Starting {settings.APP_NAME} v{settings.APP_VERSION}")
    logger.info(f"Environment: {settings.ENVIRONMENT}")

    # Initialize database
    try:
        await init_db()
        logger.info("Database initialized successfully")
    except Exception as e:
        logger.error(f"Failed to initialize database: {e}")
        raise

    # Initialize Redis
    try:
        await init_redis()
        logger.info("Redis initialized successfully")
    except Exception as e:
        logger.warning(f"Redis not available: {e}")

    # Start background scheduler
    bg_task = None
    if settings.ENVIRONMENT != "test":
        try:
            import asyncio
            from src.services.background_jobs import run_background_scheduler
            bg_task = asyncio.create_task(run_background_scheduler())
            logger.info("Background scheduler started")
        except Exception as e:
            logger.warning(f"Background scheduler failed to start: {e}")

    yield

    if bg_task:
        bg_task.cancel()

    # Shutdown
    logger.info("Shutting down application...")

    # Close database connections
    await close_db()
    logger.info("Database connections closed")

    # Close Redis connection
    await close_redis()
    logger.info("Redis connection closed")

    logger.info(f"{settings.APP_NAME} stopped")


# Create FastAPI application
app = FastAPI(
    title=settings.APP_NAME,
    description="Advanced Market Intelligence Platform for Shopee",
    version=settings.APP_VERSION,
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)


# CORS Middleware — allow extension + localhost origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Global Exception Handlers
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    """Handle validation errors"""
    logger.error(f"Validation error: {exc}")
    return JSONResponse(
        status_code=422,
        content={
            "success": False,
            "error": "Validation Error",
            "detail": exc.errors(),
        },
    )


@app.exception_handler(SQLAlchemyError)
async def sqlalchemy_exception_handler(request: Request, exc: SQLAlchemyError):
    """Handle database errors"""
    logger.error(f"Database error: {exc}")
    return JSONResponse(
        status_code=500,
        content={
            "success": False,
            "error": "Database Error",
            "detail": str(exc) if settings.DEBUG else "An error occurred while processing your request",
        },
    )


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    """Handle all other exceptions"""
    logger.error(f"Unhandled exception: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={
            "success": False,
            "error": "Internal Server Error",
            "detail": str(exc) if settings.DEBUG else "An unexpected error occurred",
        },
    )


# Health Check
@app.get("/health", tags=["Health"])
async def health_check():
    """
    Health check endpoint
    """
    return {
        "service": settings.APP_NAME,
        "status": "healthy",
        "version": settings.APP_VERSION,
        "environment": settings.ENVIRONMENT,
    }


# API Routes
from src.api import products, analytics, crawler, dashboard_router, tracking_router, search_analytics
from src.api.enrich import router as enrich_router
from src.api.keywords import router as keywords_router
from src.api.shops import router as shops_router
from src.api.market_analytics import router as market_analytics_router

app.include_router(products.router, prefix="/api/v1/products", tags=["Products"])
app.include_router(enrich_router, prefix="/api/v1/products", tags=["Enrichment"])
app.include_router(analytics.router, prefix="/api/v1/analytics", tags=["Analytics"])
app.include_router(crawler.router, prefix="/api/v1/crawler", tags=["Crawler"])
app.include_router(dashboard_router, prefix="/api/v1/dashboard", tags=["Dashboard"])
app.include_router(tracking_router, prefix="/api/v1/tracking", tags=["Tracking"])
app.include_router(search_analytics.router, tags=["Search Analytics"])
app.include_router(keywords_router, prefix="/api/v1/keywords", tags=["Keywords"])
app.include_router(shops_router, prefix="/api/v1/shops", tags=["Shops"])
app.include_router(market_analytics_router, prefix="/api/v1/dashboard", tags=["Market Analytics"])


# Root endpoint
@app.get("/", tags=["Root"])
async def root():
    """
    Root endpoint
    """
    return {
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "description": "Advanced Market Intelligence Platform for Shopee",
        "docs": "/docs",
        "health": "/health",
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "src.main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=settings.DEBUG,
        log_level=settings.LOG_LEVEL.lower(),
    )
