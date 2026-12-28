
from fastapi import APIRouter, Depends, HTTPException, Query

from app.api.sales import load_sales_data
from app.routers.auth import get_current_user

router = APIRouter(
    prefix="/customer-analytics",
    tags=["Customer Analytics"]
)


# ==========================================
# COMMON CUSTOMER DATA
# ==========================================

def load_customer_transactions():

    df = load_sales_data()

    df = df.dropna(
        subset=["customerid"]
    ).copy()

    df["customerid"] = (
        df["customerid"].astype(str)
    )

    df["invoiceno"] = (
        df["invoiceno"].astype(str)
    )

    df = df[
        df["customerid"].str.strip() != ""
    ]

    if df.empty:
        raise HTTPException(
            status_code=404,
            detail="No valid customer transactions found."
        )

    return df


# ==========================================
# 1. CUSTOMER ANALYTICS SUMMARY
# ==========================================

@router.get("/summary")
def get_customer_summary(
    current_user=Depends(get_current_user)
):

    df = load_customer_transactions()

    customer_orders = (
        df.groupby("customerid")
        .agg(
            total_orders=("invoiceno", "nunique"),
            total_revenue=("revenue", "sum"),
            total_quantity=("quantity", "sum")
        )
    )

    total_customers = len(customer_orders)

    repeat_customers = int(
        (customer_orders["total_orders"] > 1).sum()
    )

    one_time_customers = int(
        (customer_orders["total_orders"] == 1).sum()
    )

    repeat_purchase_rate = (
        repeat_customers / total_customers * 100
        if total_customers else 0
    )

    total_revenue = float(
        customer_orders["total_revenue"].sum()
    )

    average_customer_value = (
        total_revenue / total_customers
        if total_customers else 0
    )

    return {
        "total_customers": int(total_customers),
        "repeat_customers": repeat_customers,
        "one_time_customers": one_time_customers,
        "repeat_purchase_rate": round(
            repeat_purchase_rate, 2
        ),
        "total_customer_revenue": round(
            total_revenue, 2
        ),
        "average_customer_value": round(
            average_customer_value, 2
        ),
        "currency": "GBP"
    }


# ==========================================
# 2. CUSTOMER LIFETIME VALUE
# ==========================================

@router.get("/lifetime-value")
def get_customer_lifetime_value(
    limit: int = Query(default=10, ge=1, le=100),
    current_user=Depends(get_current_user)
):

    df = load_customer_transactions()

    customer_clv = (
        df.groupby("customerid")
        .agg(
            total_revenue=("revenue", "sum"),
            total_orders=("invoiceno", "nunique"),
            total_quantity=("quantity", "sum"),
            first_purchase=("invoicedate", "min"),
            last_purchase=("invoicedate", "max")
        )
        .reset_index()
    )

    customer_clv["average_order_value"] = (
        customer_clv["total_revenue"] /
        customer_clv["total_orders"]
    )

    customer_clv = customer_clv.sort_values(
        "total_revenue",
        ascending=False
    ).head(limit)

    numeric_columns = [
        "total_revenue",
        "total_orders",
        "total_quantity",
        "average_order_value"
    ]

    customer_clv[numeric_columns] = (
        customer_clv[numeric_columns].round(2)
    )

    customer_clv["first_purchase"] = (
        customer_clv["first_purchase"].dt.strftime("%Y-%m-%d")
    )

    customer_clv["last_purchase"] = (
        customer_clv["last_purchase"].dt.strftime("%Y-%m-%d")
    )

    return {
        "total_customers": len(customer_clv),
        "currency": "GBP",
        "customer_lifetime_value": (
            customer_clv.to_dict(orient="records")
        )
    }


# ==========================================
# 3. REPEAT PURCHASE ANALYSIS
# ==========================================

@router.get("/repeat-purchases")
def get_repeat_purchase_analysis(
    current_user=Depends(get_current_user)
):

    df = load_customer_transactions()

    orders = (
        df.groupby("customerid")
        .agg(
            total_orders=("invoiceno", "nunique"),
            total_revenue=("revenue", "sum")
        )
        .reset_index()
    )

    orders["purchase_type"] = (
        orders["total_orders"]
        .apply(
            lambda x: (
                "Repeat Customer"
                if x > 1
                else "One-Time Customer"
            )
        )
    )

    distribution = (
        orders["purchase_type"]
        .value_counts()
        .to_dict()
    )

    return {
        "total_customers": len(orders),
        "purchase_distribution": {
            str(key): int(value)
            for key, value in distribution.items()
        },
        "average_orders_per_customer": round(
            float(orders["total_orders"].mean()), 2
        )
    }


# ==========================================
# 4. CUSTOMER RETENTION ANALYSIS
# ==========================================

@router.get("/retention")
def get_customer_retention(
    current_user=Depends(get_current_user)
):

    df = load_customer_transactions()

    df["purchase_month"] = (
        df["invoicedate"].dt.to_period("M")
    )

    customer_months = (
        df[
            ["customerid", "purchase_month"]
        ]
        .drop_duplicates()
    )

    first_purchase = (
        customer_months.groupby("customerid")
        ["purchase_month"]
        .min()
        .rename("cohort_month")
    )

    customer_months = customer_months.join(
        first_purchase,
        on="customerid"
    )

    customer_months["period_number"] = (
        (
            customer_months["purchase_month"].dt.year
            - customer_months["cohort_month"].dt.year
        ) * 12
        +
        (
            customer_months["purchase_month"].dt.month
            - customer_months["cohort_month"].dt.month
        )
    )

    retention = (
        customer_months.groupby(
            ["cohort_month", "period_number"]
        )["customerid"]
        .nunique()
        .reset_index()
    )

    cohort_sizes = (
        retention[
            retention["period_number"] == 0
        ][
            ["cohort_month", "customerid"]
        ]
        .rename(
            columns={"customerid": "cohort_size"}
        )
    )

    retention = retention.merge(
        cohort_sizes,
        on="cohort_month"
    )

    retention["retention_rate"] = (
        retention["customerid"]
        / retention["cohort_size"] * 100
    )

    retention["cohort_month"] = (
        retention["cohort_month"].astype(str)
    )

    retention = retention.rename(
        columns={
            "customerid": "retained_customers"
        }
    )

    return {
        "total_cohorts": int(
            retention["cohort_month"].nunique()
        ),
        "retention_data": (
            retention.round(2).to_dict(
                orient="records"
            )
        )
    }


# ==========================================
# 5. PURCHASE FREQUENCY ANALYSIS
# ==========================================

@router.get("/purchase-frequency")
def get_purchase_frequency(
    current_user=Depends(get_current_user)
):

    df = load_customer_transactions()

    customer_orders = (
        df.groupby("customerid")
        ["invoiceno"]
        .nunique()
    )

    distribution = (
        customer_orders.value_counts()
        .sort_index()
    )

    return {
        "total_customers": len(customer_orders),
        "average_orders": round(
            float(customer_orders.mean()), 2
        ),
        "frequency_distribution": [
            {
                "orders": int(orders),
                "customers": int(customers)
            }
            for orders, customers in distribution.items()
        ]
    }


# ==========================================
# 6. TOP CUSTOMERS
# ==========================================

@router.get("/top-customers")
def get_top_customers(
    limit: int = Query(default=10, ge=1, le=100),
    current_user=Depends(get_current_user)
):

    df = load_customer_transactions()

    top_customers = (
        df.groupby("customerid")
        .agg(
            total_revenue=("revenue", "sum"),
            total_orders=("invoiceno", "nunique"),
            total_quantity=("quantity", "sum"),
            last_purchase=("invoicedate", "max")
        )
        .reset_index()
    )

    top_customers = top_customers.sort_values(
        "total_revenue",
        ascending=False
    ).head(limit)

    top_customers["average_order_value"] = (
        top_customers["total_revenue"]
        / top_customers["total_orders"]
    )

    top_customers["last_purchase"] = (
        top_customers["last_purchase"]
        .dt.strftime("%Y-%m-%d")
    )

    top_customers = top_customers.round(2)

    return {
        "total_customers": len(top_customers),
        "currency": "GBP",
        "top_customers": (
            top_customers.to_dict(
                orient="records"
            )
        )
    }
