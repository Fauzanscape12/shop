"""
API Dependencies
"""
from typing import AsyncGenerator
from fastapi import Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from src.core.database import get_db
from src.models.product import Product, Shop, Category


async def get_product(
    product_id: str,
    db: AsyncSession = Depends(get_db),
) -> Product:
    """
    Get product by ID or raise 404
    """
    result = await db.execute(select(Product).filter(Product.id == product_id))
    product = result.scalar_one_or_none()

    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Product with id {product_id} not found"
        )

    return product


async def get_shop(
    shop_id: str,
    db: AsyncSession = Depends(get_db),
) -> Shop:
    """
    Get shop by ID or raise 404
    """
    result = await db.execute(select(Shop).filter(Shop.id == shop_id))
    shop = result.scalar_one_or_none()

    if not shop:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Shop with id {shop_id} not found"
        )

    return shop


async def get_category(
    category_id: str,
    db: AsyncSession = Depends(get_db),
) -> Category:
    """
    Get category by ID or raise 404
    """
    result = await db.execute(select(Category).filter(Category.id == category_id))
    category = result.scalar_one_or_none()

    if not category:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Category with id {category_id} not found"
        )

    return category
