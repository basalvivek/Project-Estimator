from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from database import get_db
from models import Project
from schemas import ProjectCreate, ProjectOut
from typing import List

router = APIRouter(prefix="/api/projects", tags=["projects"])


@router.get("", response_model=List[ProjectOut])
async def list_projects(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Project).order_by(Project.name))
    return result.scalars().all()


@router.post("", response_model=ProjectOut, status_code=201)
async def create_project(data: ProjectCreate, db: AsyncSession = Depends(get_db)):
    existing = await db.execute(select(Project).where(Project.name == data.name))
    if existing.scalars().first():
        raise HTTPException(409, f"Project '{data.name}' already exists")
    project = Project(name=data.name)
    db.add(project)
    await db.commit()
    await db.refresh(project)
    return project
