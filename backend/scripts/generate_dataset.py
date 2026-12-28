import pandas as pd
import numpy as np
from pathlib import Path


# ==========================================
# 1. FILE PATHS
# ==========================================

BASE_DIR = Path(__file__).resolve().parents[2]

INPUT_FILE = (
    BASE_DIR
    / "data"
    / "processed"
    / "cleaned_online_retail.csv"
)

OUTPUT_FILE = (
    BASE_DIR
    / "data"
    / "processed"
    / "customer_rfm_analysis.csv"
)


# ==========================================
# 2. LOAD DATASET
# ==========================================

def load_data():

    if not INPUT_FILE.exists():
        raise FileNotFoundError(
            f"Dataset not found: {INPUT_FILE}"
        )

    df = pd.read_csv(INPUT_FILE)

    required_columns = [
        "invoiceno",
        "invoicedate",
        "quantity",
        "unitprice",
        "customerid"
    ]

    missing_columns = [
        col for col in required_columns
        if col not in df.columns
    ]

    if missing_columns:
        raise ValueError(
            f"Missing columns: {missing_columns}"
        )

    print("Dataset loaded:", df.shape)

    return df


# ==========================================
# 3. CLEAN TRANSACTION DATA
# ==========================================

def clean_data(df):

    df = df.copy()

    df["invoicedate"] = pd.to_datetime(
        df["invoicedate"],
        errors="coerce"
    )

    numeric_columns = [
        "customerid",
        "quantity",
        "unitprice"
    ]

    for col in numeric_columns:
        df[col] = pd.to_numeric(
            df[col],
            errors="coerce"
        )

    df = df.dropna(
        subset=[
            "customerid",
            "invoicedate",
            "quantity",
            "unitprice"
        ]
    )

    # Remove cancelled invoices
    cancelled = (
        df["invoiceno"]
        .astype(str)
        .str.strip()
        .str.upper()
        .str.startswith("C")
    )

    df = df[~cancelled]

    # Keep valid sales transactions
    df = df[
        (df["quantity"] > 0) &
        (df["unitprice"] > 0)
    ]

    # Calculate transaction revenue
    df["revenue"] = (
        df["quantity"] * df["unitprice"]
    )

    df = df[
        np.isfinite(df["revenue"]) &
        (df["revenue"] > 0)
    ]

    # Customer IDs are expected to be whole numbers
    valid_customer_ids = (
        df["customerid"] > 0
    ) & (
        df["customerid"] % 1 == 0
    )

    df = df[valid_customer_ids].copy()

    df["customerid"] = (
        df["customerid"].astype("int64")
    )

    if df.empty:
        raise ValueError(
            "No valid sales transactions found."
        )

    print("Clean transactions:", df.shape)

    return df


# ==========================================
# 4. CALCULATE RFM
# ==========================================

def calculate_rfm(df):

    # Reference date: one day after last transaction
    reference_date = (
        df["invoicedate"].max()
        + pd.Timedelta(days=1)
    )

    rfm = df.groupby("customerid").agg(

        Recency=(
            "invoicedate",
            lambda x: (
                reference_date - x.max()
            ).days
        ),

        Frequency=(
            "invoiceno",
            "nunique"
        ),

        Monetary=(
            "revenue",
            "sum"
        )

    ).reset_index()

    print("RFM calculation completed.")

    return rfm


# ==========================================
# 5. RFM SCORING
# ==========================================

def calculate_rfm_scores(rfm):

    rfm = rfm.copy()

    # Recency: lower value is better
    # Frequency: higher value is better
    # Monetary: higher value is better

    rfm["R_Score"] = (
        pd.qcut(
            rfm["Recency"].rank(
                method="first",
                ascending=False
            ),
            5,
            labels=[1, 2, 3, 4, 5]
        ).astype(int)
    )

    rfm["F_Score"] = (
        pd.qcut(
            rfm["Frequency"].rank(
                method="first"
            ),
            5,
            labels=[1, 2, 3, 4, 5]
        ).astype(int)
    )

    rfm["M_Score"] = (
        pd.qcut(
            rfm["Monetary"].rank(
                method="first"
            ),
            5,
            labels=[1, 2, 3, 4, 5]
        ).astype(int)
    )

    rfm["RFM_Score"] = (
        rfm["R_Score"] * 100
        + rfm["F_Score"] * 10
        + rfm["M_Score"]
    )

    print("RFM scoring completed.")

    return rfm


# ==========================================
# 6. CUSTOMER SEGMENTATION
# ==========================================

def assign_segments(rfm):

    rfm = rfm.copy()

    def get_segment(row):

        r = row["R_Score"]
        f = row["F_Score"]

        if r >= 4 and f >= 4:
            return "Champions"

        elif r >= 4 and f <= 3:
            return "Recent Customers"

        elif r <= 2 and f >= 3:
            return "At Risk"

        elif r == 3 and f >= 4:
            return "Loyal Customers"

        else:
            return "Lost / Regular Customers"

    rfm["Segment"] = rfm.apply(
        get_segment,
        axis=1
    )

    print("Customer segmentation completed.")

    return rfm


# ==========================================
# 7. SAVE DATASET
# ==========================================

def save_dataset(rfm):

    OUTPUT_FILE.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    rfm.to_csv(
        OUTPUT_FILE,
        index=False
    )

    print("\nRFM DATASET GENERATED SUCCESSFULLY")

    print("Total Customers:", len(rfm))

    print("\nSegment Distribution:")

    print(
        rfm["Segment"]
        .value_counts()
        .to_string()
    )

    print("\nSaved File:", OUTPUT_FILE)


# ==========================================
# 8. MAIN PIPELINE
# ==========================================

def main():

    print("\nStarting InsightIQ RFM Pipeline...\n")

    df = load_data()

    df = clean_data(df)

    rfm = calculate_rfm(df)

    rfm = calculate_rfm_scores(rfm)

    rfm = assign_segments(rfm)

    save_dataset(rfm)


if __name__ == "__main__":
    main()