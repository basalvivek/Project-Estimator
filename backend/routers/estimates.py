from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.sql import func
from database import get_db
from models import Estimate, EstimateItem
from schemas import EstimateCreate, EstimateUpdate, EstimateOut
from datetime import datetime

router = APIRouter(prefix="/api/estimates", tags=["estimates"])


@router.get("", response_model=EstimateOut)
async def get_estimate(project_id: int = Query(...), db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Estimate)
        .where(Estimate.project_id == project_id)
        .order_by(Estimate.created_at.desc())
    )
    estimate = result.scalars().first()
    if not estimate:
        raise HTTPException(404, "No estimate found for this project")
    return estimate


@router.post("", response_model=EstimateOut, status_code=201)
async def create_estimate(data: EstimateCreate, db: AsyncSession = Depends(get_db)):
    estimate = Estimate(**data.model_dump())
    db.add(estimate)
    await db.commit()
    await db.refresh(estimate)
    return estimate


@router.put("/{id}", response_model=EstimateOut)
async def update_estimate(id: int, data: EstimateUpdate, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Estimate).where(Estimate.id == id))
    estimate = result.scalars().first()
    if not estimate:
        raise HTTPException(404, "Estimate not found")

    update_data = data.model_dump(exclude_none=True)
    rate_changed = "person_day_cost_gbp" in update_data

    for k, v in update_data.items():
        setattr(estimate, k, v)
    estimate.updated_at = datetime.utcnow()

    if rate_changed:
        items_result = await db.execute(
            select(EstimateItem).where(EstimateItem.estimate_id == id)
        )
        for item in items_result.scalars().all():
            item.line_cost_gbp = item.person_days * estimate.person_day_cost_gbp

    await db.commit()
    await db.refresh(estimate)
    return estimate
