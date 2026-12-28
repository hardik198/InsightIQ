import pickle
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler

# ==========================================
# 1. CONFIGURATION
# ==========================================

BASE_DIR = Path(__file__).resolve().parents[2]

MODEL_DIR = BASE_DIR / "artifacts"
MODEL_FILE = MODEL_DIR / "customer_anomaly_model.joblib"

FEATURES = [
    "Recency",
    "Frequency",
    "Monetary"
]

RANDOM_STATE = 42
MIN_TRAINING_CUSTOMERS = 2


# ==========================================
# 2. DATA VALIDATION
# ==========================================

def validate_customer_data(df, min_customers=1):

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

    for col in FEATURES:
        X[col] = pd.to_numeric(
            X[col],
            errors="coerce"
        )

    if X.isnull().any().any():
        raise ValueError(
            "Customer data contains missing or non-numeric values."
        )

    values = X.to_numpy(dtype=float)

    if not np.isfinite(values).all():
        raise ValueError(
            "Customer data contains infinite values."
        )

    if (values < 0).any():
        raise ValueError(
            "RFM values cannot be negative."
        )

    if len(X) < min_customers:
        raise ValueError(
            f"At least {min_customers} customers are required."
        )

    if (X.nunique() == 1).all():
        raise ValueError(
            "Customer data does not contain enough variation."
        )

    return X


# ==========================================
# 3. PREPROCESSING
# ==========================================

def preprocess_customer_data(X):

    X_log = np.log1p(X)

    scaler = StandardScaler()

    X_scaled = scaler.fit_transform(X_log)

    return scaler, X_scaled


# ==========================================
# 4. TRAIN ANOMALY DETECTION MODEL
# ==========================================

def train_anomaly_model(df, contamination=0.05):

    if not 0 < contamination <= 0.5:
        raise ValueError(
            "Contamination must be greater than 0 and at most 0.5."
        )

    X = validate_customer_data(
        df,
        min_customers=MIN_TRAINING_CUSTOMERS
    )

    scaler, X_scaled = preprocess_customer_data(X)

    model = IsolationForest(
        n_estimators=200,
        contamination=contamination,
        random_state=RANDOM_STATE,
        n_jobs=-1
    )

    predictions = model.fit_predict(X_scaled)

    anomaly_scores = model.decision_function(X_scaled)

    results = df.copy()

    results["Anomaly_Label"] = [
        "Anomaly" if value == -1 else "Normal"
        for value in predictions
    ]

    results["Anomaly_Score"] = np.round(
        anomaly_scores,
        6
    )

    anomaly_count = int(np.sum(predictions == -1))
    normal_count = int(np.sum(predictions == 1))

    MODEL_DIR.mkdir(
        parents=True,
        exist_ok=True
    )

    artifact = {
        "model": model,
        "scaler": scaler,
        "features": FEATURES.copy(),
        "contamination": float(contamination),
        "random_state": RANDOM_STATE,
        "preprocessing": "log1p + StandardScaler"
    }

    joblib.dump(artifact, MODEL_FILE)

    return {
        "model": "Isolation Forest",
        "total_customers": len(X),
        "normal_customers": normal_count,
        "anomaly_customers": anomaly_count,
        "anomaly_percentage": round(
            anomaly_count / len(X) * 100,
            2
        ),
        "contamination": float(contamination),
        "model_saved": True,
        "model_path": str(MODEL_FILE),
        "results": results
    }


# ==========================================
# 5. LOAD SAVED MODEL
# ==========================================

def load_anomaly_model():

    if not MODEL_FILE.exists():
        raise FileNotFoundError(
            "Trained anomaly detection model not found. "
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
        TypeError
    ) as e:
        raise ValueError(
            f"Unable to load anomaly model: {e!s}"
        ) from e

    required_keys = {
        "model",
        "scaler",
        "features",
        "contamination"
    }

    if not isinstance(artifact, dict):
        raise TypeError(
            "Invalid anomaly model artifact."
        )

    if not required_keys.issubset(artifact):
        raise ValueError(
            "Anomaly model artifact is incomplete."
        )

    if artifact["features"] != FEATURES:
        raise ValueError(
            "Model features do not match current RFM features."
        )

    if not isinstance(artifact["model"], IsolationForest):
        raise TypeError(
            "Invalid Isolation Forest model."
        )

    if not isinstance(artifact["scaler"], StandardScaler):
        raise TypeError(
            "Invalid StandardScaler artifact."
        )

    if not hasattr(artifact["model"], "n_features_in_"):
        raise ValueError(
            "Anomaly model is not fitted."
        )

    if artifact["model"].n_features_in_ != len(FEATURES):
        raise ValueError(
            "Anomaly model feature count is incorrect."
        )

    if not hasattr(artifact["scaler"], "n_features_in_"):
        raise ValueError(
            "Anomaly scaler is not fitted."
        )

    if artifact["scaler"].n_features_in_ != len(FEATURES):
        raise ValueError(
            "Anomaly scaler feature count is incorrect."
        )

    return artifact


# ==========================================
# 6. PREDICT ANOMALIES
# ==========================================

def predict_anomalies(df):

    artifact = load_anomaly_model()

    X = validate_customer_data(
        df,
        min_customers=1
    )

    model = artifact["model"]
    scaler = artifact["scaler"]

    X_log = np.log1p(X)

    X_scaled = scaler.transform(X_log)

    predictions = model.predict(X_scaled)

    scores = model.decision_function(X_scaled)

    return [
        {
            "label": (
                "Anomaly"
                if prediction == -1
                else "Normal"
            ),
            "anomaly_score": round(float(score), 6)
        }
        for prediction, score in zip(
            predictions,
            scores
        )
    ]
