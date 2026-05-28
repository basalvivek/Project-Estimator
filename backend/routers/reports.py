import os
from collections import defaultdict
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import HTMLResponse, Response
from jinja2 import Environment, FileSystemLoader
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

import weasyprint

from database import get_db
from models import Estimate

router = APIRouter(prefix="/api/estimates", tags=["reports"])

_template_dir = os.path.join(os.path.dirname(__file__), "..", "templates")
_jinja = Environment(loader=FileSystemLoader(_template_dir))


def _fmt_currency(value):
    try:
        return f"{float(value):,.2f}"
    except Exception:
        return "0.00"


_jinja.filters["currency"] = _fmt_currency


async def _report_context(id: int, db: AsyncSession) -> dict:
    result = await db.execute(
        select(Estimate)
        .options(selectinload(Estimate.project), selectinload(Estimate.items))
        .where(Estimate.id == id)
    )
    estimate = result.scalars().first()
    if not estimate:
        raise HTTPException(404, "Estimate not found")

    items_by_cc = defaultdict(list)
    for item in estimate.items:
        items_by_cc[item.cost_centre].append(item)

    CC_ORDER = [
        "Requirements & Design",
        "Development",
        "Testing & Quality Checks",
        "Security",
        "Infrastructure",
        "Documentation & Training",
        "Support",
        "Miscellaneous",
    ]

    cost_centres = []
    base_total = Decimal("0")
    total_days = Decimal("0")

    for cc_name in CC_ORDER:
        if cc_name not in items_by_cc:
            continue
        cc_items = items_by_cc[cc_name]
        cc_days = sum(i.person_days for i in cc_items)
        cc_cost = sum(i.line_cost_gbp for i in cc_items)
        base_total += cc_cost
        total_days += cc_days
        cost_centres.append({"name": cc_name, "rows": cc_items, "days": cc_days, "cost": cc_cost})

    contingency_pct = estimate.contingency_pct or Decimal("0")
    vat_pct = estimate.vat_pct or Decimal("0")
    contingency_amount = base_total * (contingency_pct / 100)
    subtotal_after_contingency = base_total + contingency_amount
    vat_amount = subtotal_after_contingency * (vat_pct / 100)
    grand_total = subtotal_after_contingency + vat_amount

    return {
        "estimate": estimate,
        "project": estimate.project,
        "cost_centres": cost_centres,
        "total_days": total_days,
        "base_total": base_total,
        "contingency_pct": contingency_pct,
        "contingency_amount": contingency_amount,
        "subtotal_after_contingency": subtotal_after_contingency,
        "vat_pct": vat_pct,
        "vat_amount": vat_amount,
        "grand_total": grand_total,
    }


@router.get("/{id}/report/html", response_class=HTMLResponse)
async def report_html(id: int, db: AsyncSession = Depends(get_db)):
    ctx = await _report_context(id, db)
    return _jinja.get_template("report.html").render(**ctx, print_mode=False)


@router.get("/{id}/report/print", response_class=HTMLResponse)
async def report_print(id: int, db: AsyncSession = Depends(get_db)):
    ctx = await _report_context(id, db)
    return _jinja.get_template("report.html").render(**ctx, print_mode=True)


@router.get("/{id}/report/pdf")
async def report_pdf(id: int, db: AsyncSession = Depends(get_db)):
    ctx = await _report_context(id, db)
    html = _jinja.get_template("report.html").render(**ctx, print_mode=True)
    pdf = weasyprint.HTML(string=html).write_pdf()
    filename = ctx["project"].name.replace(" ", "_") + "_estimate.pdf"
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
