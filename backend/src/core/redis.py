"""
Redis Client Configuration
"""
import redis.asyncio as redis
from typing import Optional
from src.core.config import settings

# Redis client instance
redis_client: Optional[redis.Redis] = None


async def get_redis() -> Optional[redis.Redis]:
    """
    Get Redis client instance
    """
    return redis_client


async def init_redis():
    """
    Initialize Redis connection
    """
    global redis_client
    redis_client = await redis.from_url(
        settings.REDIS_URL,
        encoding="utf-8",
        decode_responses=True,
        max_connections=50,
    )


async def close_redis():
    """
    Close Redis connection
    """
    if redis_client:
        await redis_client.close()


class RedisCache:
    """Redis cache wrapper"""

    def __init__(self, prefix: str = "cache"):
        self.prefix = prefix

    def _make_key(self, key: str) -> str:
        """Create prefixed key"""
        return f"{self.prefix}:{key}"

    async def get(self, key: str) -> Optional[str]:
        try:
            client = await get_redis()
            if not client:
                return None
            return await client.get(self._make_key(key))
        except Exception:
            return None

    async def set(self, key: str, value: str, ttl: int = None) -> bool:
        try:
            client = await get_redis()
            if not client:
                return False
            ttl = ttl or settings.REDIS_CACHE_TTL
            await client.set(self._make_key(key), value, ex=ttl)
            return True
        except Exception:
            return False

    async def delete(self, key: str) -> bool:
        try:
            client = await get_redis()
            if not client:
                return False
            await client.delete(self._make_key(key))
            return True
        except Exception:
            return False

    async def exists(self, key: str) -> bool:
        try:
            client = await get_redis()
            if not client:
                return False
            return await client.exists(self._make_key(key)) > 0
        except Exception:
            return False

    async def expire(self, key: str, ttl: int) -> bool:
        try:
            client = await get_redis()
            if not client:
                return False
            await client.expire(self._make_key(key), ttl)
            return True
        except Exception:
            return False


# Cache instance
cache = RedisCache()
