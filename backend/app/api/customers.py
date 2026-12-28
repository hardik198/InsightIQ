from pathlib import Path

import numpy as np
import pandas as pd
from fastapi import APIRouter, Depends, HTTPException
from sklearn.metrics import (
    calinski_harabasz_score,
    davies_bouldin_score,
    silhouette_score,
)

from app.routers.auth import get_current_user
from app.schemas.customer import (
    CustomerPredictionRequest,
    CustomerPredictionResponse,
)
from app.services.customer_segmentation import (
    load_customer_segmentation_model,
    predict_customer_clusters,
    train_customer_segmentation,
    validate_rfm_data,
)

router = APIRouter(
    prefix="/customers",
    tags=["Customer Analytics"]
)

BASE_DIR = Path(__file__).resolve().parents[3]

DATA_FILE = (
    BASE_DIR / "data" / "processed"
    / "customer_rfm_analysis.csv"
)


# =====================================
# 1. LOAD CUSTOMER DATA
# =====================================

def load_customer_data():

    if not DATA_FILE.exists():
        raise HTTPException(
            status_code=404,
            detail="Customer RFM dataset not found"
        )

    try:
        df = pd.read_csv(DATA_FILE)

        if df.empty:
            raise HTTPException(
                status_code=400,
                detail="Customer dataset is empty"
            )

        return df

    except HTTPException:
        raise

    except (
        OSError,
        pd.errors.ParserError,
        UnicodeDecodeError
    ) as e:
        raise HTTPException(
            status_code=500,
            detail=f"Dataset loading error: {e!s}"
        ) from e


# =====================================
# 2. CUSTOMER SEGMENTS API
# =====================================

@router.get("/segments")
def get_customer_segments(
    current_user=Depends(get_current_user)
):

    df = load_customer_data()

    if "Segment" not in df.columns:
        raise HTTPException(
            status_code=500,
            detail="Segment column not found"
        )

    segment_counts = df["Segment"].value_counts().to_dict()

    return {
        "total_customers": len(df),
        "customer_segments": {
            str(key): int(value)
            for key, value in segment_counts.items()
        }
    }


# =====================================
# 3. TRAIN CUSTOMER ML MODEL
# =====================================

@router.post("/train")
def train_model(
    current_user=Depends(get_current_user)
):

    df = load_customer_data()

    try:
        result = train_customer_segmentation(df)

        return {
            "message": "Customer ML model trained successfully",
            **result
        }

    except ValueError as e:
        raise HTTPException(
            status_code=400,
            detail=str(e)
        ) from e

    except RuntimeError as e:
        raise HTTPException(
            status_code=500,
            detail=f"Model training error: {e!s}"
        ) from e


# =====================================
# 4. PREDICT CUSTOMER CLUSTERS
# =====================================

@router.post(
    "/predict",
    response_model=CustomerPredictionResponse
)
def predict_customers(
    request: CustomerPredictionRequest,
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

        predictions = predict_customer_clusters(
            customer_data
        )

        return {
            "predictions": predictions,
            "total_customers": len(predictions),
            "model": "K-Means Clustering"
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

    except RuntimeError as e:
        raise HTTPException(
            status_code=500,
            detail=f"Prediction error: {e!s}"
        ) from e


# =====================================
# 5. ANALYZE SAVED K-MEANS MODEL
# =====================================

@router.get("/kmeans-segments")
def get_kmeans_segments(
    current_user=Depends(get_current_user)
):

    df = load_customer_data()

    try:
        artifact = load_customer_segmentation_model()

        X = validate_rfm_data(df)

        scaler = artifact["scaler"]
        model = artifact["model"]

        X_scaled = scaler.transform(
            np.log1p(X)
        )

        clusters = model.predict(X_scaled)

        cluster_counts = (
            pd.Series(clusters)
            .value_counts()
            .sort_index()
        )

        centers = np.expm1(
            scaler.inverse_transform(
                model.cluster_centers_
            )
        )

        cluster_centers = []

        for cluster_id, center in enumerate(centers):

            cluster_centers.append({
                "cluster": int(cluster_id),
                "recency": round(float(center[0]), 2),
                "frequency": round(float(center[1]), 2),
                "monetary": round(float(center[2]), 2)
            })

        unique_clusters = np.unique(clusters)

        if (
            len(unique_clusters) >= 2
            and len(unique_clusters) < len(X)
        ):
            silhouette = silhouette_score(
                X_scaled,
                clusters
            )

            davies_bouldin = davies_bouldin_score(
                X_scaled,
                clusters
            )

            calinski_harabasz = calinski_harabasz_score(
                X_scaled,
                clusters
            )

        else:
            silhouette = None
            davies_bouldin = None
            calinski_harabasz = None

        return {
            "model": "K-Means Clustering",
            "total_customers": len(X),
            "number_of_clusters": int(model.n_clusters),

            "silhouette_score": (
                round(float(silhouette), 4)
                if silhouette is not None else None
            ),

            "davies_bouldin_score": (
                round(float(davies_bouldin), 4)
                if davies_bouldin is not None else None
            ),

            "calinski_harabasz_score": (
                round(float(calinski_harabasz), 2)
                if calinski_harabasz is not None else None
            ),

            "cluster_distribution": {
                str(key): int(value)
                for key, value in cluster_counts.items()
            },

            "cluster_centers": cluster_centers,

            "model_loaded": True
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

    except RuntimeError as e:
        raise HTTPException(
            status_code=500,
            detail=f"K-Means analysis error: {e!s}"
        ) from e
