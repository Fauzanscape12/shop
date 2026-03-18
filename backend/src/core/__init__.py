"""
Core Package
"""
from src.core.config import settings
from src.core.database import get_db, init_db, close_db
from src.core.redis import get_redis, init_redis, close_redis, cache
from src.core.logger import logger, setup_logging

__all__ = [
    "settings",
    "get_db",
    "init_db",
    "close_db",
    "get_redis",
    "init_redis",
    "close_redis",
    "cache",
    "logger",
    "setup_logging",
]
