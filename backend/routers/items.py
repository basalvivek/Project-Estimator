from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from database import get_db
from models import Estimate, EstimateItem
from schemas import EstimateItemCreate, EstimateItemUpdate, EstimateItemOut
from typing import List

router = APIRouter(prefix="/api/estimates", tags=["items"])


async def _get_estimate(id: int, db: AsyncSession) -> Estimate:
    result = await db.execute(select(Estimate).where(Estimate.id == id))
    estimate = result.scalars().first()
    if not estimate:
        raise HTTPException(404, "Estimate not found")
    return estimate


@router.get("/{id}/items", response_model=List[EstimateItemOut])
async def list_items(id: int, db: AsyncSession = Depends(get_db)):
    await _get_estimate(id, db)
    result = await db.execute(
        select(EstimateItem).where(EstimateItem.estimate_id == id)
    )
    return result.scalars().all()


@router.post("/{id}/items", response_model=EstimateItemOut, status_code=201)
async def add_item(id: int, data: EstimateItemCreate, db: AsyncSession = Depends(get_db)):
    estimate = await _get_estimate(id, db)
    line_cost = data.person_days * estimate.person_day_cost_gbp
    item = EstimateItem(
        estimate_id=id,
        cost_centre=data.cost_centre,
        topic=data.topic,
        label=data.label,
        person_days=data.person_days,
        line_cost_gbp=line_cost,
    )
    db.add(item)
    await db.commit()
    await db.refresh(item)
    return item


@router.put("/{id}/items/{item_id}", response_model=EstimateItemOut)
async def update_item(
    id: int, item_id: int, data: EstimateItemUpdate, db: AsyncSession = Depends(get_db)
):
    estimate = await _get_estimate(id, db)
    result = await db.execute(
        select(EstimateItem).where(
            EstimateItem.id == item_id, EstimateItem.estimate_id == id
        )
    )
    item = result.scalars().first()
    if not item:
        raise HTTPException(404, "Item not found")
    for k, v in data.model_dump(exclude_none=True).items():
        setattr(item, k, v)
    item.line_cost_gbp = item.person_days * estimate.person_day_cost_gbp
    await db.commit()
    await db.refresh(item)
    return item


@router.delete("/{id}/items/{item_id}", status_code=204)
async def delete_item(id: int, item_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(EstimateItem).where(
            EstimateItem.id == item_id, EstimateItem.estimate_id == id
        )
    )
    item = result.scalars().first()
    if not item:
        raise HTTPException(404, "Item not found")
    await db.delete(item)
    await db.commit()
