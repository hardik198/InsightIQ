
import json
from pathlib import Path

import numpy as np
import pandas as pd
from fastapi import APIRouter, Depends, HTTPException

from app.routers.auth import get_current_user

router = APIRouter(
    prefix="/forecast",
    tags=["Sales Forecast"]
)


# =====================================
# FILE PATHS
# =====================================

BASE_DIR = Path(__file__).resolve().parents[3]

FORECAST_FILE = (
    BASE_DIR
    / "reports"
    / "forecasting"
    / "future_sales_forecast.csv"
)

METRICS_FILE = (
    BASE_DIR
    / "reports"
    / "forecasting"
    / "model_evaluation.json"
)

COMPARISON_FILE = (
    BASE_DIR
    / "reports"
    / "forecasting"
    / "actual_vs_predicted.csv"
)


# =====================================
# HELPER: VALIDATE NUMERIC COLUMNS
# =====================================

def validate_numeric_columns(df, columns):

    for col in columns:

        df[col] = pd.to_numeric(
            df[col],
            errors="coerce"
        )

    df = df.replace(
        [np.inf, -np.inf],
        np.nan
    )

    df = df.dropna(
        subset=columns
    )

    return df


# =====================================
# 1. NEXT 7 DAYS FORECAST
# =====================================

@router.get("/next-7-days")
def get_sales_forecast(
    current_user=Depends(get_current_user)
):

    if not FORECAST_FILE.exists():

        raise HTTPException(
            status_code=404,
            detail=(
                "Forecast file not found. "
                "Run the ML model first."
            )
        )

    try:

        df = pd.read_csv(
            FORECAST_FILE
        )

        required = [
            "Date",
            "Predicted_Revenue",
            "Lower_Estimate",
            "Upper_Estimate",
            "Interval_Width"
        ]

        missing_columns = [
            col
            for col in required
            if col not in df.columns
        ]

        if missing_columns:

            raise HTTPException(
                status_code=500,
                detail=(
                    "Missing forecast columns: "
                    + ", ".join(missing_columns)
                )
            )

        df = df[required].copy()

        df["Date"] = pd.to_datetime(
            df["Date"],
            errors="coerce"
        ).dt.strftime("%Y-%m-%d")

        numeric_columns = [
            "Predicted_Revenue",
            "Lower_Estimate",
            "Upper_Estimate",
            "Interval_Width"
        ]

        df = validate_numeric_columns(
            df,
            numeric_columns
        )

        invalid_rows = (
            (df["Predicted_Revenue"] < 0)
            | (df["Lower_Estimate"] < 0)
            | (df["Upper_Estimate"] < 0)
            | (
                df["Lower_Estimate"]
                > df["Predicted_Revenue"]
            )
            | (
                df["Upper_Estimate"]
                < df["Predicted_Revenue"]
            )
        )

        if invalid_rows.any():

            raise HTTPException(
                status_code=500,
                detail="Invalid prediction interval values."
            )

        if len(df) == 0:

            raise HTTPException(
                status_code=500,
                detail="No valid forecast records available."
            )

        return {
            "forecast_days": len(df),
            "interval_type": (
                "Empirical historical error range"
            ),
            "forecast": df.to_dict(
                orient="records"
            )
        }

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
            detail=str(error)
        ) from error


# =====================================
# 2. MODEL EVALUATION
# =====================================

@router.get("/model-metrics")
def get_model_metrics(
    current_user=Depends(get_current_user)
):

    if not METRICS_FILE.exists():

        raise HTTPException(
            status_code=404,
            detail=(
                "Model evaluation file not found. "
                "Run the ML model first."
            )
        )

    try:

        with open(
            METRICS_FILE,
            "r",
            encoding="utf-8"
        ) as file:

            metrics = json.load(file)

        if not isinstance(metrics, dict):

            raise HTTPException(
                status_code=500,
                detail="Invalid model evaluation format."
            )

        return metrics

    except HTTPException:
        raise

    except (
        OSError,
        json.JSONDecodeError
    ) as error:

        raise HTTPException(
            status_code=500,
            detail=str(error)
        ) from error


# =====================================
# 3. ACTUAL VS PREDICTED COMPARISON
# =====================================

@router.get("/actual-vs-predicted")
def get_actual_vs_predicted(
    current_user=Depends(get_current_user)
):

    if not COMPARISON_FILE.exists():

        raise HTTPException(
            status_code=404,
            detail=(
                "Comparison file not found. "
                "Run the ML model first."
            )
        )

    try:

        df = pd.read_csv(
            COMPARISON_FILE
        )

        required = [
            "Date",
            "Actual_Revenue",
            "Predicted_Revenue"
        ]

        missing_columns = [
            col
            for col in required
            if col not in df.columns
        ]

        if missing_columns:

            raise HTTPException(
                status_code=500,
                detail=(
                    "Missing comparison columns: "
                    + ", ".join(missing_columns)
                )
            )

        df = df[required].copy()

        df["Date"] = pd.to_datetime(
            df["Date"],
            errors="coerce"
        ).dt.strftime("%Y-%m-%d")

        numeric_columns = [
            "Actual_Revenue",
            "Predicted_Revenue"
        ]

        df = validate_numeric_columns(
            df,
            numeric_columns
        )

        if len(df) == 0:

            raise HTTPException(
                status_code=500,
                detail="No valid comparison records available."
            )

        return {
            "validation_days": len(df),
            "comparison": df.to_dict(
                orient="records"
            )
        }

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
            detail=str(error)
        ) from error
