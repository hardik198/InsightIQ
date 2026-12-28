
from pathlib import Path

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException

from app.routers.auth import get_current_user

router = APIRouter(
    prefix="/dashboard",
    tags=["Dashboard"]
)

BASE_DIR = Path(__file__).resolve().parents[3]

DATA_FILE = (
    BASE_DIR / "data" / "processed"
    / "cleaned_online_retail.csv"
)


@router.get("/kpis")
def get_dashboard_kpis(
    current_user=Depends(get_current_user)
):

    if not DATA_FILE.exists():
        raise HTTPException(
            status_code=404,
            detail="Dataset not found"
        )

    df = pd.read_csv(DATA_FILE)

    # Keep valid sales only
    df = df[
        (~df["invoiceno"].astype(str).str.startswith("C")) &
        (df["quantity"] > 0) &
        (df["unitprice"] > 0)
    ].copy()

    df["revenue"] = df["quantity"] * df["unitprice"]

    total_revenue = df["revenue"].sum()
    total_orders = df["invoiceno"].nunique()
    total_customers = df["customerid"].nunique()

    average_order_value = (
        total_revenue / total_orders
        if total_orders > 0 else 0
    )

    return {
        "total_revenue": round(float(total_revenue), 2),
        "total_orders": int(total_orders),
        "total_customers": int(total_customers),
        "average_order_value": round(
            float(average_order_value), 2
        )
    }
