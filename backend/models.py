from sqlalchemy import Column, Integer, String, Numeric, ForeignKey, DateTime, Date
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base


class Project(Base):
    __tablename__ = "projects"
    id = Column(Integer, primary_key=True)
    name = Column(String(255), unique=True, nullable=False)
    created_at = Column(DateTime, server_default=func.now())
    estimates = relationship("Estimate", back_populates="project", cascade="all, delete-orphan")


class Estimate(Base):
    __tablename__ = "estimates"
    id = Column(Integer, primary_key=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    person_day_cost_gbp = Column(Numeric(10, 2), nullable=False, default=0)
    contingency_pct = Column(Numeric(5, 2), default=0)
    vat_pct = Column(Numeric(5, 2), default=20)
    start_date = Column(Date, nullable=True)
    end_date = Column(Date, nullable=True)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now())
    project = relationship("Project", back_populates="estimates")
    items = relationship("EstimateItem", back_populates="estimate", cascade="all, delete-orphan")


class EstimateItem(Base):
    __tablename__ = "estimate_items"
    id = Column(Integer, primary_key=True)
    estimate_id = Column(Integer, ForeignKey("estimates.id", ondelete="CASCADE"), nullable=False)
    cost_centre = Column(String(100), nullable=False)
    topic = Column(String(100), nullable=False)
    label = Column(String(255), nullable=True)
    person_days = Column(Numeric(8, 2), nullable=False)
    line_cost_gbp = Column(Numeric(12, 2), nullable=False, default=0)
    estimate = relationship("Estimate", back_populates="items")
