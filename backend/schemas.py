from pydantic import BaseModel
from typing import Optional, List
from datetime import date, datetime
from decimal import Decimal


class ProjectCreate(BaseModel):
    name: str


class ProjectOut(BaseModel):
    id: int
    name: str
    created_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class EstimateCreate(BaseModel):
    project_id: int
    person_day_cost_gbp: Decimal
    contingency_pct: Decimal = Decimal("0")
    vat_pct: Decimal = Decimal("20")
    start_date: Optional[date] = None
    end_date: Optional[date] = None


class EstimateUpdate(BaseModel):
    person_day_cost_gbp: Optional[Decimal] = None
    contingency_pct: Optional[Decimal] = None
    vat_pct: Optional[Decimal] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None


class EstimateOut(BaseModel):
    id: int
    project_id: int
    person_day_cost_gbp: Decimal
    contingency_pct: Decimal
    vat_pct: Decimal
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class EstimateItemCreate(BaseModel):
    cost_centre: str
    topic: str
    label: Optional[str] = None
    person_days: Decimal


class EstimateItemUpdate(BaseModel):
    cost_centre: Optional[str] = None
    topic: Optional[str] = None
    label: Optional[str] = None
    person_days: Optional[Decimal] = None


class EstimateItemOut(BaseModel):
    id: int
    estimate_id: int
    cost_centre: str
    topic: str
    label: Optional[str] = None
    person_days: Decimal
    line_cost_gbp: Decimal

    model_config = {"from_attributes": True}
