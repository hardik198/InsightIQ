from pathlib import Path

import numpy as np
import pandas as pd


# ==========================================
# 1. CONFIGURATION
# ==========================================

BASE_DIR = Path(__file__).resolve().parents[2]

INPUT_FILE = BASE_DIR / "data" / "raw" / "online_retail.xlsx"

OUTPUT_DIR = BASE_DIR / "data" / "processed"

OUTPUT_FILE = OUTPUT_DIR / "cleaned_online_retail.csv"

REQUIRED_COLUMNS = [
    "invoiceno",
    "stockcode",
    "description",
    "quantity",
    "invoicedate",
    "unitprice",
    "customerid",
    "country"
]


# ==========================================
# 2. LOAD DATASET
# ==========================================

def load_dataset():

    print("1. Checking dataset...", flush=True)

    if not INPUT_FILE.exists():
        raise FileNotFoundError(
            f"Dataset not found: {INPUT_FILE}"
        )

    print("2. Reading Excel file...", flush=True)

    df = pd.read_excel(
        INPUT_FILE,
        engine="calamine"
    )

    print("Excel loaded:", df.shape, flush=True)

    return df


# ==========================================
# 3. CLEAN COLUMN NAMES
# ==========================================

def clean_column_names(df):

    df.columns = (
        df.columns.astype(str)
        .str.strip()
        .str.lower()
        .str.replace(" ", "_", regex=False)
    )

    missing_columns = [
        column
        for column in REQUIRED_COLUMNS
        if column not in df.columns
    ]

    if missing_columns:
        raise ValueError(
            f"Required columns missing: {missing_columns}"
        )

    return df


# ==========================================
# 4. REMOVE DUPLICATES
# ==========================================

def remove_duplicates(df):

    print("3. Removing duplicate rows...", flush=True)

    before = len(df)

    df = df.drop_duplicates().copy()

    removed = before - len(df)

    print("Duplicate rows removed:", removed, flush=True)

    return df


# ==========================================
# 5. HANDLE MISSING VALUES
# ==========================================

def handle_missing_values(df):

    print("4. Handling missing values...", flush=True)

    before = len(df)

    df = df.dropna(
        subset=[
            "invoiceno",
            "stockcode",
            "description",
            "customerid",
            "invoicedate"
        ]
    ).copy()

    removed = before - len(df)

    print(
        "Rows removed due to missing required values:",
        removed,
        flush=True
    )

    return df


# ==========================================
# 6. CONVERT DATA TYPES
# ==========================================

def convert_data_types(df):

    print("5. Converting data types...", flush=True)

    numeric_columns = [
        "quantity",
        "unitprice"
    ]

    for column in numeric_columns:

        df[column] = pd.to_numeric(
            df[column],
            errors="coerce"
        )

    df["invoicedate"] = pd.to_datetime(
        df["invoicedate"],
        errors="coerce"
    )

    before = len(df)

    df = df.dropna(
        subset=[
            "quantity",
            "unitprice",
            "invoicedate"
        ]
    ).copy()

    removed = before - len(df)

    print(
        "Rows removed due to invalid numeric/date values:",
        removed,
        flush=True
    )

    # Remove infinite numeric values
    valid_numeric = np.isfinite(
        df[["quantity", "unitprice"]].to_numpy(dtype=float)
    ).all(axis=1)

    df = df.loc[valid_numeric].copy()

    return df


# ==========================================
# 7. CALCULATE REVENUE
# ==========================================

def calculate_revenue(df):

    print("6. Calculating revenue...", flush=True)

    df["revenue"] = (
        df["quantity"] * df["unitprice"]
    )

    return df


# ==========================================
# 8. CREATE DATE FEATURES
# ==========================================

def create_date_features(df):

    print("7. Creating date features...", flush=True)

    df["year"] = df["invoicedate"].dt.year

    df["month"] = df["invoicedate"].dt.month

    df["day"] = df["invoicedate"].dt.day

    df["hour"] = df["invoicedate"].dt.hour

    return df


# ==========================================
# 9. SAVE CLEANED DATASET
# ==========================================

def save_dataset(df):

    print("8. Saving cleaned dataset...", flush=True)

    if df.empty:
        raise ValueError(
            "Cleaned dataset is empty. Nothing to save."
        )

    OUTPUT_DIR.mkdir(
        parents=True,
        exist_ok=True
    )

    df.to_csv(
        OUTPUT_FILE,
        index=False
    )

    print("Saved File:", OUTPUT_FILE, flush=True)


# ==========================================
# 10. MAIN PIPELINE
# ==========================================

def main():

    df = load_dataset()

    original_rows = len(df)

    df = clean_column_names(df)

    df = remove_duplicates(df)

    df = handle_missing_values(df)

    df = convert_data_types(df)

    df = calculate_revenue(df)

    df = create_date_features(df)

    save_dataset(df)

    print("\nDATA CLEANING COMPLETED!", flush=True)

    print("Original Rows:", original_rows)

    print("Cleaned Rows:", len(df))

    print(
        "Total Rows Removed:",
        original_rows - len(df)
    )

    print(
        "Cancelled invoices:",
        df["invoiceno"].astype(str).str.startswith("C").sum()
    )

    print(
        "Negative quantity records:",
        (df["quantity"] < 0).sum()
    )

    print(
        "Zero or negative price records:",
        (df["unitprice"] <= 0).sum()
    )

    print("Final Dataset Shape:", df.shape)


if __name__ == "__main__":
    main()
