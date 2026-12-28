import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error

# ==================================================
# 1. FILE PATHS
# ==================================================

PROJECT_DIR = Path(__file__).resolve().parents[3]

INPUT_FILE = PROJECT_DIR / "data" / "processed" / "cleaned_online_retail.csv"

OUTPUT_FILE = PROJECT_DIR / "reports" / "forecasting" / "future_sales_forecast.csv"

METRICS_FILE = PROJECT_DIR / "reports" / "forecasting" / "model_evaluation.json"

COMPARISON_FILE = PROJECT_DIR / "reports" / "forecasting" / "actual_vs_predicted.csv"


# ==================================================
# 2. CONFIGURATION
# ==================================================

FORECAST_DAYS = 7
VALIDATION_DAYS = 28
MAX_VALIDATION_FOLDS = 3
MIN_TRAINING_DAYS = 60

INTERVAL_COVERAGE = 0.90
RANDOM_STATE = 42


# ==================================================
# 3. LOAD AND PREPARE DATA
# ==================================================

def load_daily_sales():

    if not INPUT_FILE.exists():
        raise FileNotFoundError(f"Dataset not found: {INPUT_FILE}")

    df = pd.read_csv(INPUT_FILE)

    required_columns = [
        "invoiceno",
        "invoicedate",
        "quantity",
        "unitprice"
    ]

    for col in required_columns:
        if col not in df.columns:
            raise ValueError(f"Missing column: {col}")

    df["invoicedate"] = pd.to_datetime(
        df["invoicedate"], errors="coerce"
    )

    df["quantity"] = pd.to_numeric(
        df["quantity"], errors="coerce"
    )

    df["unitprice"] = pd.to_numeric(
        df["unitprice"], errors="coerce"
    )

    df = df.dropna(
        subset=["invoicedate", "quantity", "unitprice"]
    )

    cancelled = (
        df["invoiceno"]
        .astype(str)
        .str.strip()
        .str.upper()
        .str.startswith("C")
    )

    df = df[~cancelled]

    df = df[
        (df["quantity"] > 0) &
        (df["unitprice"] > 0)
    ].copy()

    df["revenue"] = df["quantity"] * df["unitprice"]

    df = df[np.isfinite(df["revenue"])].copy()

    df["date"] = df["invoicedate"].dt.normalize()

    daily_sales = (
        df.groupby("date")["revenue"]
        .sum()
        .sort_index()
    )

    daily_sales = daily_sales.asfreq("D", fill_value=0)

    if len(daily_sales) < MIN_TRAINING_DAYS + VALIDATION_DAYS:
        raise ValueError("Not enough daily sales data for validation.")

    if not np.isfinite(daily_sales.values).all():
        raise ValueError("Daily sales contains invalid values.")

    print("Daily sales records:", len(daily_sales))

    return daily_sales


# ==================================================
# 4. FEATURE ENGINEERING
# ==================================================

FEATURE_COLUMNS = [
    "day_of_week",
    "day",
    "month",
    "day_of_year",
    "lag_1",
    "lag_7",
    "lag_14",
    "lag_28",
    "rolling_mean_7",
    "rolling_mean_28"
]


def create_features(data):

    df = pd.DataFrame({"revenue": data})

    df["day_of_week"] = df.index.dayofweek
    df["day"] = df.index.day
    df["month"] = df.index.month
    df["day_of_year"] = df.index.dayofyear

    df["lag_1"] = df["revenue"].shift(1)
    df["lag_7"] = df["revenue"].shift(7)
    df["lag_14"] = df["revenue"].shift(14)
    df["lag_28"] = df["revenue"].shift(28)

    df["rolling_mean_7"] = (
        df["revenue"].shift(1).rolling(7).mean()
    )

    df["rolling_mean_28"] = (
        df["revenue"].shift(1).rolling(28).mean()
    )

    return df.dropna()


# ==================================================
# 5. TRAIN RANDOM FOREST
# ==================================================

def train_model(X, y):

    model = RandomForestRegressor(
        n_estimators=200,
        max_depth=10,
        min_samples_leaf=2,
        random_state=RANDOM_STATE,
        n_jobs=-1
    )

    model.fit(X, y)

    return model


# ==================================================
# 6. FUTURE PREDICTIONS
# ==================================================

def predict_future(model, history, days):

    values = list(history.astype(float))

    predictions = []

    last_date = history.index[-1]

    for step in range(1, days + 1):

        future_date = last_date + pd.Timedelta(days=step)

        features = {
            "day_of_week": future_date.dayofweek,
            "day": future_date.day,
            "month": future_date.month,
            "day_of_year": future_date.dayofyear,

            "lag_1": values[-1],
            "lag_7": values[-7],
            "lag_14": values[-14],
            "lag_28": values[-28],

            "rolling_mean_7": np.mean(values[-7:]),
            "rolling_mean_28": np.mean(values[-28:])
        }

        X_future = pd.DataFrame(
            [features],
            columns=FEATURE_COLUMNS
        )

        prediction = float(model.predict(X_future)[0])

        prediction = max(0, prediction)

        predictions.append(prediction)

        values.append(prediction)

    return predictions


# ==================================================
# 7. SEASONAL NAIVE BASELINE
# ==================================================

def predict_baseline(history, days):

    values = list(history.astype(float))

    predictions = []

    for _ in range(days):

        prediction = float(values[-7])

        predictions.append(prediction)

        values.append(prediction)

    return predictions


# ==================================================
# 8. EVALUATION METRICS
# ==================================================

def calculate_metrics(actual, predicted):

    actual = np.asarray(actual, dtype=float)
    predicted = np.asarray(predicted, dtype=float)

    mae = mean_absolute_error(actual, predicted)

    rmse = np.sqrt(mean_squared_error(actual, predicted))

    actual_total = actual.sum()

    if actual_total > 0:
        wape = (
            np.abs(actual - predicted).sum() / actual_total
        ) * 100
    else:
        wape = None

    return {
        "mae": float(mae),
        "rmse": float(rmse),
        "wape": float(wape) if wape is not None else None
    }


# ==================================================
# 9. UNCERTAINTY CALCULATION
# ==================================================

def calculate_uncertainty_margin(
    absolute_errors,
    coverage=INTERVAL_COVERAGE
):

    errors = np.asarray(absolute_errors, dtype=float)

    errors = errors[np.isfinite(errors)]

    if len(errors) == 0:
        raise ValueError("No valid validation errors available.")

    if not 0 < coverage < 1:
        raise ValueError("Coverage must be between 0 and 1.")

    sorted_errors = np.sort(errors)

    rank = int(
        np.ceil((len(sorted_errors) + 1) * coverage)
    )

    rank = min(rank, len(sorted_errors))

    return float(sorted_errors[rank - 1])


# ==================================================
# 10. WALK-FORWARD VALIDATION
# ==================================================

def evaluate_model(daily_sales):

    available_days = len(daily_sales) - MIN_TRAINING_DAYS

    validation_folds = min(
        MAX_VALIDATION_FOLDS,
        available_days // VALIDATION_DAYS
    )

    if validation_folds < 1:
        raise ValueError("Not enough data for walk-forward validation.")

    validation_start = (
        len(daily_sales) - validation_folds * VALIDATION_DAYS
    )

    all_actual = []
    all_rf_predictions = []
    all_baseline_predictions = []
    all_absolute_errors = []

    all_comparisons = []
    fold_results = []

    print("\nWALK-FORWARD VALIDATION")
    print("-----------------------------")

    for fold in range(validation_folds):

        train_end = (
            validation_start + fold * VALIDATION_DAYS
        )

        train_data = daily_sales.iloc[:train_end]

        actual_values = daily_sales.iloc[
            train_end:train_end + VALIDATION_DAYS
        ]

        train_features = create_features(train_data)

        X_train = train_features[FEATURE_COLUMNS]
        y_train = train_features["revenue"]

        model = train_model(X_train, y_train)

        rf_predictions = predict_future(
            model, train_data, VALIDATION_DAYS
        )

        baseline_predictions = predict_baseline(
            train_data, VALIDATION_DAYS
        )

        actual = actual_values.values

        rf_metrics = calculate_metrics(
            actual, rf_predictions
        )

        baseline_metrics = calculate_metrics(
            actual, baseline_predictions
        )

        absolute_errors = np.abs(
            actual - np.asarray(rf_predictions)
        )

        all_absolute_errors.extend(absolute_errors.tolist())

        all_actual.extend(actual.tolist())
        all_rf_predictions.extend(rf_predictions)
        all_baseline_predictions.extend(baseline_predictions)

        fold_comparison = pd.DataFrame({
            "Date": actual_values.index.strftime("%Y-%m-%d"),
            "Actual_Revenue": actual,
            "Predicted_Revenue": rf_predictions,
            "Fold": fold + 1
        })

        all_comparisons.append(fold_comparison)

        fold_results.append({
            "fold": fold + 1,
            "validation_start": str(actual_values.index[0].date()),
            "validation_end": str(actual_values.index[-1].date()),
            "mae": round(rf_metrics["mae"], 2),
            "rmse": round(rf_metrics["rmse"], 2),
            "wape": (
                round(rf_metrics["wape"], 2)
                if rf_metrics["wape"] is not None else None
            ),
            "baseline_mae": round(baseline_metrics["mae"], 2)
        })

        print(
            f"Fold {fold + 1}: "
            f"MAE={rf_metrics['mae']:.2f}, "
            f"RMSE={rf_metrics['rmse']:.2f}"
        )

    # Combined Random Forest metrics
    rf_metrics = calculate_metrics(
        all_actual, all_rf_predictions
    )

    # Combined baseline metrics
    baseline_metrics = calculate_metrics(
        all_actual, all_baseline_predictions
    )

    if baseline_metrics["mae"] > 0:

        improvement = (
            (baseline_metrics["mae"] - rf_metrics["mae"])
            / baseline_metrics["mae"]
        ) * 100

    else:
        improvement = None

    uncertainty_margin = calculate_uncertainty_margin(
        all_absolute_errors
    )

    # This is calibration-sample coverage, not independent test coverage.
    empirical_coverage = (
        np.asarray(all_absolute_errors) <= uncertainty_margin
    ).mean() * 100

    # Save predictions from every validation fold
    COMPARISON_FILE.parent.mkdir(
        parents=True, exist_ok=True
    )

    comparison_df = pd.concat(
        all_comparisons, ignore_index=True
    )

    comparison_df.to_csv(
        COMPARISON_FILE, index=False
    )

    print("\nCOMBINED MODEL EVALUATION")
    print("-----------------------------")

    print("Validation folds:", validation_folds)
    print("Validation days:", len(all_actual))
    print("Random Forest MAE:", round(rf_metrics["mae"], 2))
    print("Random Forest RMSE:", round(rf_metrics["rmse"], 2))
    print("Random Forest WAPE:", rf_metrics["wape"])
    print("Baseline MAE:", round(baseline_metrics["mae"], 2))
    print("Baseline RMSE:", round(baseline_metrics["rmse"], 2))
    print("Baseline WAPE:", baseline_metrics["wape"])
    print("MAE improvement:", improvement)
    print("Uncertainty margin:", round(uncertainty_margin, 2))
    print("Calibration-sample coverage:", round(empirical_coverage, 2), "%")

    return {
        "mae": rf_metrics["mae"],
        "rmse": rf_metrics["rmse"],
        "wape": rf_metrics["wape"],

        "baseline_mae": baseline_metrics["mae"],
        "baseline_rmse": baseline_metrics["rmse"],
        "baseline_wape": baseline_metrics["wape"],

        "improvement_percent": improvement,

        "validation_days": len(all_actual),
        "validation_folds": validation_folds,

        "uncertainty_margin": uncertainty_margin,
        "target_interval_coverage": INTERVAL_COVERAGE,
        "calibration_empirical_coverage": empirical_coverage,

        "calibration_sample_count": len(all_absolute_errors),

        "fold_results": fold_results
    }


# ==================================================
# 11. SAVE MODEL EVALUATION
# ==================================================

def save_metrics(results):

    metrics = {
        "model_name": "Random Forest Regressor",
        "validation_method": "Walk-forward validation",

        "validation_days": results["validation_days"],
        "validation_folds": results["validation_folds"],

        "mae": round(results["mae"], 2),
        "rmse": round(results["rmse"], 2),

        "wape": (
            round(results["wape"], 2)
            if results["wape"] is not None else None
        ),

        "baseline_model": "Seasonal Naive (7-day)",

        "baseline_mae": round(results["baseline_mae"], 2),
        "baseline_rmse": round(results["baseline_rmse"], 2),

        "baseline_wape": (
            round(results["baseline_wape"], 2)
            if results["baseline_wape"] is not None else None
        ),

        "mae_improvement_percent": (
            round(results["improvement_percent"], 2)
            if results["improvement_percent"] is not None else None
        ),

        "target_prediction_interval_coverage": results[
            "target_interval_coverage"
        ],

        "calibration_empirical_coverage_percent": round(
            results["calibration_empirical_coverage"], 2
        ),

        "calibration_sample_count": results[
            "calibration_sample_count"
        ],

        "empirical_uncertainty_margin": round(
            results["uncertainty_margin"], 2
        ),

        "fold_results": results["fold_results"],

        "evaluation_note": (
            "Calibration-sample coverage is measured on the same "
            "walk-forward errors used to estimate the uncertainty margin. "
            "It is not an independent test of future interval coverage."
        )
    }

    METRICS_FILE.parent.mkdir(
        parents=True, exist_ok=True
    )

    with open(
        METRICS_FILE, "w", encoding="utf-8"
    ) as file:

        json.dump(
            metrics,
            file,
            indent=4,
            allow_nan=False
        )

    print("\nModel evaluation saved:", METRICS_FILE)


# ==================================================
# 12. GENERATE 7-DAY FORECAST
# ==================================================

def generate_forecast():

    print("\nStarting InsightIQ Sales Forecasting...\n")

    daily_sales = load_daily_sales()

    print("\nEvaluating model...")

    evaluation_results = evaluate_model(daily_sales)

    save_metrics(evaluation_results)

    uncertainty_margin = evaluation_results[
        "uncertainty_margin"
    ]

    print("\nTraining final model...")

    features = create_features(daily_sales)

    X = features[FEATURE_COLUMNS]
    y = features["revenue"]

    model = train_model(X, y)

    print("\nGenerating next 7 days forecast...")

    predictions = np.asarray(
        predict_future(model, daily_sales, FORECAST_DAYS),
        dtype=float
    )

    lower_estimates = np.maximum(
        0, predictions - uncertainty_margin
    )

    upper_estimates = predictions + uncertainty_margin

    future_dates = pd.date_range(
        start=daily_sales.index[-1] + pd.Timedelta(days=1),
        periods=FORECAST_DAYS,
        freq="D"
    )

    result = pd.DataFrame({

        "Date": future_dates.strftime("%Y-%m-%d"),

        "Predicted_Revenue": np.round(
            predictions, 2
        ),

        "Lower_Estimate": np.round(
            lower_estimates, 2
        ),

        "Upper_Estimate": np.round(
            upper_estimates, 2
        ),

        "Interval_Width": np.round(
            upper_estimates - lower_estimates, 2
        )
    })

    OUTPUT_FILE.parent.mkdir(
        parents=True, exist_ok=True
    )

    result.to_csv(
        OUTPUT_FILE, index=False
    )

    print("\nFORECAST GENERATED SUCCESSFULLY")

    print(result.to_string(index=False))

    print("\nSaved forecast:", OUTPUT_FILE)


# ==================================================
# 13. MAIN
# ==================================================

if __name__ == "__main__":

    generate_forecast()