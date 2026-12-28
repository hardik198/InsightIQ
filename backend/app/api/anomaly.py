
from pathlib import Path

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, Query

from app.routers.auth import get_current_user
from app.schemas.anomaly import AnomalyPredictionRequest
from app.services.customer_anomaly import (
    load_anomaly_model,
    predict_anomalies,
    train_anomaly_model,
)

router = APIRouter(
    prefix="/anomaly",
    tags=["Customer Anomaly Detection"]
)

BASE_DIR = Path(__file__).resolve().parents[3]

DATA_FILE = (
    BASE_DIR / "data" / "processed"
    / "customer_rfm_analysis.csv"
)


# ==========================================
# 1. LOAD CUSTOMER DATA
# ==========================================

def load_customer_data():

    if not DATA_FILE.exists():
        raise HTTPException(
            status_code=404,
            detail="Customer RFM dataset not found."
        )

    try:
        df = pd.read_csv(DATA_FILE)

        if df.empty:
            raise HTTPException(
                status_code=400,
                detail="Customer dataset is empty."
            )

        required_columns = [
            "customerid",
            "Recency",
            "Frequency",
            "Monetary"
        ]

        missing_columns = [
            col for col in required_columns
            if col not in df.columns
        ]

        if missing_columns:
            raise HTTPException(
                status_code=400,
                detail=f"Missing columns: {missing_columns}"
            )

        return df

    except HTTPException:
        raise

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Dataset loading error: {e!s}"
        ) from e


# ==========================================
# 2. TRAIN ANOMALY DETECTION MODEL
# ==========================================

@router.post("/train")
def train_anomaly_detection(
    contamination: float = Query(
        default=0.05,
        gt=0,
        le=0.5
    ),
    current_user=Depends(get_current_user)
):

    df = load_customer_data()

    try:
        result = train_anomaly_model(
            df,
            contamination=contamination
        )

        result.pop("results", None)

        return {
            "message": "Anomaly detection model trained successfully.",
            **result
        }

    except ValueError as e:
        raise HTTPException(
            status_code=400,
            detail=str(e)
        ) from e

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Anomaly training error: {e!s}"
        ) from e


# ==========================================
# 3. PREDICT CUSTOMER ANOMALIES
# ==========================================

@router.post("/predict")
def predict_customer_anomalies(
    request: AnomalyPredictionRequest,
    current_user=Depends(get_current_user)
):

    if not request.customers:
        raise HTTPException(
            status_code=400,
            detail="At least one customer is required."
        )

    try:
        customer_data = pd.DataFrame(
            [
                customer.model_dump()
                for customer in request.customers
            ]
        )

        predictions = predict_anomalies(
            customer_data
        )

        return {
            "model": "Isolation Forest",
            "total_customers": len(predictions),
            "predictions": predictions
        }

    except FileNotFoundError as e:
        raise HTTPException(
            status_code=404,
            detail=str(e)
        ) from e

    except ValueError as e:
        raise HTTPException(
            status_code=400,
            detail=str(e)
        ) from e

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Anomaly prediction error: {e!s}"
        ) from e


# ==========================================
# 4. CHECK MODEL STATUS
# ==========================================

@router.get("/status")
def anomaly_model_status(
    current_user=Depends(get_current_user)
):

    try:
        artifact = load_anomaly_model()

        return {
            "model": "Isolation Forest",
            "status": "trained",
            "contamination": artifact["contamination"],
            "features": artifact["features"]
        }

    except FileNotFoundError:
        return {
            "model": "Isolation Forest",
            "status": "not trained"
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Model status error: {e!s}"
        ) from e


# ==========================================
# 5. GET ANOMALY RESULTS FOR ALL CUSTOMERS
# ==========================================

@router.get("/results")
def get_all_customer_anomaly_results(
    current_user=Depends(get_current_user)
):

    try:
        df = load_customer_data()

        load_anomaly_model()

        rfm_data = df[
            ["Recency", "Frequency", "Monetary"]
        ].copy()

        predictions = predict_anomalies(rfm_data)

        if len(predictions) != len(df):
            raise ValueError(
                "Prediction count does not match customer count."
            )

        results = []

        for (_, row), prediction in zip(
            df.iterrows(),
            predictions
        ):

            results.append({
                "customer_id": str(row["customerid"]),
                "recency": float(row["Recency"]),
                "frequency": float(row["Frequency"]),
                "monetary": float(row["Monetary"]),
                "label": prediction["label"],
                "anomaly_score": float(
                    prediction["anomaly_score"]
                )
            })

        anomaly_count = sum(
            1 for item in results
            if item["label"] == "Anomaly"
        )

        normal_count = sum(
            1 for item in results
            if item["label"] == "Normal"
        )

        total_customers = len(results)

        anomaly_percentage = (
            round(
                (anomaly_count / total_customers) * 100,
                2
            )
            if total_customers > 0
            else 0
        )

        return {
            "model": "Isolation Forest",
            "total_customers": total_customers,
            "anomaly_count": anomaly_count,
            "normal_count": normal_count,
            "anomaly_percentage": anomaly_percentage,
            "results": results
        }

    except FileNotFoundError as e:
        raise HTTPException(
            status_code=404,
            detail=str(e)
        ) from e

    except ValueError as e:
        raise HTTPException(
            status_code=400,
            detail=str(e)
        ) from e

    except HTTPException:
        raise

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Anomaly results error: {e!s}"
        ) from e
