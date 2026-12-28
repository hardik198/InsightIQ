
import pickle
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.metrics import (
    calinski_harabasz_score,
    davies_bouldin_score,
    silhouette_score,
)
from sklearn.preprocessing import StandardScaler

# ==========================================
# 1. CONFIGURATION
# ==========================================

BASE_DIR = Path(__file__).resolve().parents[2]

MODEL_DIR = BASE_DIR / "artifacts"
MODEL_FILE = MODEL_DIR / "customer_kmeans_model.joblib"

FEATURES = [
    "Recency",
    "Frequency",
    "Monetary"
]

MIN_CLUSTERS = 2
MAX_CLUSTERS = 8
RANDOM_STATE = 42
N_INIT = 10


# ==========================================
# 2. DATA VALIDATION
# ==========================================

def validate_rfm_data(df, min_customers=1):

    if not isinstance(df, pd.DataFrame):
        raise TypeError(
            "Input must be a pandas DataFrame."
        )

    missing_columns = [
        col for col in FEATURES
        if col not in df.columns
    ]

    if missing_columns:
        raise ValueError(
            f"Missing RFM columns: {missing_columns}"
        )

    X = df[FEATURES].copy()

    for column in FEATURES:
        X[column] = pd.to_numeric(
            X[column],
            errors="coerce"
        )

    if X.isnull().any().any():
        raise ValueError(
            "RFM data contains missing or non-numeric values."
        )

    values = X.to_numpy(dtype=float)

    if not np.isfinite(values).all():
        raise ValueError(
            "RFM data contains infinite values."
        )

    if (values < 0).any():
        raise ValueError(
            "RFM values cannot be negative."
        )

    if len(X) < min_customers:
        raise ValueError(
            f"At least {min_customers} customers are required."
        )

    return X


# ==========================================
# 3. PREPROCESSING
# ==========================================

def preprocess_rfm_data(X):

    X_log = np.log1p(X)

    scaler = StandardScaler()

    X_scaled = scaler.fit_transform(X_log)

    return scaler, X_scaled


# ==========================================
# 4. EVALUATE CLUSTER COUNTS
# ==========================================

def evaluate_cluster_counts(X_scaled):

    results = []

    unique_rows = np.unique(
        X_scaled,
        axis=0
    ).shape[0]

    max_k = min(
        MAX_CLUSTERS,
        len(X_scaled) - 1,
        unique_rows - 1
    )

    if max_k < MIN_CLUSTERS:
        raise ValueError(
            "Not enough distinct customer records for clustering."
        )

    for k in range(MIN_CLUSTERS, max_k + 1):

        model = KMeans(
            n_clusters=k,
            random_state=RANDOM_STATE,
            n_init=N_INIT
        )

        labels = model.fit_predict(X_scaled)

        actual_clusters = np.unique(labels)

        if len(actual_clusters) < 2:
            continue

        if len(actual_clusters) >= len(X_scaled):
            continue

        silhouette = silhouette_score(
            X_scaled,
            labels
        )

        davies_bouldin = davies_bouldin_score(
            X_scaled,
            labels
        )

        calinski_harabasz = calinski_harabasz_score(
            X_scaled,
            labels
        )

        results.append({
            "k": int(k),
            "inertia": float(model.inertia_),
            "silhouette_score": float(silhouette),
            "davies_bouldin_score": float(davies_bouldin),
            "calinski_harabasz_score": float(calinski_harabasz)
        })

    if not results:
        raise ValueError(
            "No valid clustering configuration was found."
        )

    return results


# ==========================================
# 5. TRAIN FINAL K-MEANS MODEL
# ==========================================

def train_customer_segmentation(df):

    X = validate_rfm_data(
        df,
        min_customers=3
    )

    scaler, X_scaled = preprocess_rfm_data(X)

    evaluation_results = evaluate_cluster_counts(
        X_scaled
    )

    best_result = max(
        evaluation_results,
        key=lambda result: result["silhouette_score"]
    )

    best_k = best_result["k"]

    final_model = KMeans(
        n_clusters=best_k,
        random_state=RANDOM_STATE,
        n_init=N_INIT
    )

    cluster_labels = final_model.fit_predict(
        X_scaled
    )

    cluster_counts = (
        pd.Series(cluster_labels)
        .value_counts()
        .sort_index()
    )

    centers_log = scaler.inverse_transform(
        final_model.cluster_centers_
    )

    centers_original = np.expm1(
        centers_log
    )

    cluster_centers = []

    for cluster_id, center in enumerate(centers_original):

        cluster_centers.append({
            "cluster": int(cluster_id),
            "recency": round(float(center[0]), 2),
            "frequency": round(float(center[1]), 2),
            "monetary": round(float(center[2]), 2)
        })

    MODEL_DIR.mkdir(
        parents=True,
        exist_ok=True
    )

    model_artifact = {
        "model": final_model,
        "scaler": scaler,
        "features": FEATURES.copy(),
        "n_clusters": int(best_k),
        "random_state": RANDOM_STATE,
        "preprocessing": "log1p + StandardScaler"
    }

    joblib.dump(
        model_artifact,
        MODEL_FILE
    )

    return {
        "model": "K-Means Clustering",
        "total_customers": len(X),
        "number_of_clusters": int(best_k),

        "best_model_evaluation": {
            "silhouette_score": round(
                best_result["silhouette_score"], 4
            ),
            "davies_bouldin_score": round(
                best_result["davies_bouldin_score"], 4
            ),
            "calinski_harabasz_score": round(
                best_result["calinski_harabasz_score"], 2
            ),
            "inertia": round(
                best_result["inertia"], 2
            )
        },

        "cluster_distribution": {
            str(key): int(value)
            for key, value in cluster_counts.items()
        },

        "cluster_centers": cluster_centers,

        "model_saved": True,
        "model_path": str(MODEL_FILE),

        "evaluation_by_k": [
            {
                key: (
                    round(value, 4)
                    if key != "k"
                    else value
                )
                for key, value in result.items()
            }
            for result in evaluation_results
        ]
    }


# ==========================================
# 6. LOAD SAVED MODEL
# ==========================================

def load_customer_segmentation_model():

    if not MODEL_FILE.exists():
        raise FileNotFoundError(
            "Trained customer segmentation model not found. "
            "Train the model first."
        )

    try:
        artifact = joblib.load(MODEL_FILE)

    except (
        OSError,
        EOFError,
        pickle.UnpicklingError,
        AttributeError,
        ImportError,
        ValueError,
        TypeError,
        KeyError
    ) as error:
        raise ValueError(
            f"Unable to load customer segmentation model: {error!s}"
        ) from error

    required_keys = {
        "model",
        "scaler",
        "features",
        "n_clusters"
    }

    if not isinstance(artifact, dict):
        raise TypeError(
            "Invalid customer segmentation artifact."
        )

    if not required_keys.issubset(artifact):
        raise ValueError(
            "Customer segmentation artifact is incomplete."
        )

    if artifact["features"] != FEATURES:
        raise ValueError(
            "Model features do not match current RFM features."
        )

    if not isinstance(artifact["model"], KMeans):
        raise TypeError(
            "Invalid K-Means model artifact."
        )

    if not isinstance(artifact["scaler"], StandardScaler):
        raise TypeError(
            "Invalid StandardScaler artifact."
        )

    model = artifact["model"]
    scaler = artifact["scaler"]

    if not hasattr(model, "cluster_centers_"):
        raise ValueError(
            "K-Means model is not fitted."
        )

    if not hasattr(scaler, "n_features_in_"):
        raise ValueError(
            "Scaler is not fitted."
        )

    if model.n_features_in_ != len(FEATURES):
        raise ValueError(
            "K-Means model feature count is incorrect."
        )

    if scaler.n_features_in_ != len(FEATURES):
        raise ValueError(
            "Scaler feature count is incorrect."
        )

    if model.n_clusters != artifact["n_clusters"]:
        raise ValueError(
            "Stored cluster count does not match model."
        )

    return artifact


# ==========================================
# 7. PREDICT CUSTOMER CLUSTERS
# ==========================================

def predict_customer_clusters(df):

    artifact = load_customer_segmentation_model()

    X = validate_rfm_data(
        df,
        min_customers=1
    )

    model = artifact["model"]
    scaler = artifact["scaler"]

    X_log = np.log1p(X)

    X_scaled = scaler.transform(X_log)

    predictions = model.predict(X_scaled)

    return predictions.tolist()
