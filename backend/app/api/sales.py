from pathlib import Path

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, Query

from app.routers.auth import get_current_user

router = APIRouter(
    prefix="/sales",
    tags=["Sales Analytics"]
)

BASE_DIR = Path(__file__).resolve().parents[3]

DATA_FILE = (
    BASE_DIR
    / "data"
    / "processed"
    / "cleaned_online_retail.csv"
)


# ==========================================
# COMMON DATA LOADER
# ==========================================

def load_sales_data():

    if not DATA_FILE.exists():
        raise HTTPException(
            status_code=404,
            detail="Sales dataset not found."
        )

    try:
        df = pd.read_csv(DATA_FILE)

        required_columns = [
            "invoiceno",
            "stockcode",
            "description",
            "quantity",
            "invoicedate",
            "unitprice",
            "customerid",
            "country"
        ]

        missing_columns = [
            col for col in required_columns
            if col not in df.columns
        ]

        if missing_columns:
            raise HTTPException(
                status_code=400,
                detail=f"Missing dataset columns: {missing_columns}"
            )

        # Remove invalid transactions
        df = df[
            (~df["invoiceno"].astype(str).str.startswith("C")) &
            (pd.to_numeric(df["quantity"], errors="coerce") > 0) &
            (pd.to_numeric(df["unitprice"], errors="coerce") > 0)
        ].copy()

        df["quantity"] = pd.to_numeric(
            df["quantity"],
            errors="coerce"
        )

        df["unitprice"] = pd.to_numeric(
            df["unitprice"],
            errors="coerce"
        )

        df["invoicedate"] = pd.to_datetime(
            df["invoicedate"],
            errors="coerce"
        )

        df = df.dropna(
            subset=[
                "invoicedate",
                "quantity",
                "unitprice",
                "invoiceno"
            ]
        )

        df["revenue"] = (
            df["quantity"] * df["unitprice"]
        )

        return df

    except HTTPException:
        raise

    except (
        OSError,
        pd.errors.ParserError,
        UnicodeDecodeError,
        ValueError
    ) as error:
        raise HTTPException(
            status_code=500,
            detail=f"Error processing sales data: {error!s}"
        ) from error


# ==========================================
# 1. MONTHLY REVENUE
# ==========================================

@router.get("/monthly-revenue")
def get_monthly_revenue(
    current_user=Depends(get_current_user)
):

    df = load_sales_data()

    monthly = (
        df.groupby(
            df["invoicedate"].dt.to_period("M")
        )
        .agg(
            revenue=("revenue", "sum"),
            orders=("invoiceno", "nunique")
        )
        .reset_index()
    )

    monthly["invoicedate"] = (
        monthly["invoicedate"].astype(str)
    )

    monthly["revenue"] = (
        monthly["revenue"].round(2)
    )

    monthly = monthly.rename(
        columns={"invoicedate": "month"}
    )

    return {
        "total_months": len(monthly),
        "monthly_sales": monthly.to_dict(
            orient="records"
        )
    }


# ==========================================
# 2. TOP PRODUCTS
# ==========================================

@router.get("/top-products")
def get_top_products(
    limit: int = Query(default=10, ge=1, le=50),
    current_user=Depends(get_current_user)
):

    df = load_sales_data()

    products = (
        df.groupby(
            ["stockcode", "description"],
            dropna=False
        )
        .agg(
            revenue=("revenue", "sum"),
            units_sold=("quantity", "sum"),
            orders=("invoiceno", "nunique")
        )
        .reset_index()
    )

    products = products.sort_values(
        by="revenue",
        ascending=False
    ).head(limit)

    products["revenue"] = (
        products["revenue"].round(2)
    )

    products = products.fillna({
        "description": "Unknown Product"
    })

    return {
        "total_products": len(products),
        "top_products": products.to_dict(
            orient="records"
        )
    }


# ==========================================
# 3. COUNTRY PERFORMANCE
# ==========================================

@router.get("/country-performance")
def get_country_performance(
    limit: int = Query(default=10, ge=1, le=50),
    current_user=Depends(get_current_user)
):

    df = load_sales_data()

    df["country"] = (
        df["country"]
        .fillna("Unknown")
        .astype(str)
    )

    countries = (
        df.groupby("country")
        .agg(
            revenue=("revenue", "sum"),
            orders=("invoiceno", "nunique"),
            customers=("customerid", "nunique"),
            units_sold=("quantity", "sum")
        )
        .reset_index()
    )

    countries = countries.sort_values(
        by="revenue",
        ascending=False
    ).head(limit)

    countries["revenue"] = (
        countries["revenue"].round(2)
    )

    return {
        "total_countries": len(countries),
        "country_performance": countries.to_dict(
            orient="records"
        )
    }


# ==========================================
# 4. SALES SUMMARY
# ==========================================

@router.get("/summary")
def get_sales_summary(
    current_user=Depends(get_current_user)
):

    df = load_sales_data()

    total_revenue = float(
        df["revenue"].sum()
    )

    total_orders = int(
        df["invoiceno"].nunique()
    )

    total_customers = int(
        df["customerid"].nunique()
    )

    total_products = int(
        df["stockcode"].nunique()
    )

    total_units = int(
        df["quantity"].sum()
    )

    average_order_value = (
        total_revenue / total_orders
        if total_orders > 0
        else 0
    )

    return {
        "total_revenue": round(
            total_revenue, 2
        ),
        "total_orders": total_orders,
        "total_customers": total_customers,
        "total_products": total_products,
        "total_units_sold": total_units,
        "average_order_value": round(
            average_order_value, 2
        ),
        "currency": "GBP",
        "first_transaction": (
            df["invoicedate"].min().strftime("%Y-%m-%d")
        ),
        "last_transaction": (
            df["invoicedate"].max().strftime("%Y-%m-%d")
        )
    }
