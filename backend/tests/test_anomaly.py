from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_anomaly_model_status():
    response = client.get("/anomaly/status")

    assert response.status_code == 200

    data = response.json()

    assert data["model"] == "Isolation Forest"
    assert data["status"] in ["trained", "not trained"]


def test_train_invalid_contamination():
    response = client.post(
        "/anomaly/train?contamination=0"
    )

    assert response.status_code == 422


def test_train_contamination_above_limit():
    response = client.post(
        "/anomaly/train?contamination=0.6"
    )

    assert response.status_code == 422


def test_predict_empty_customers():
    response = client.post(
        "/anomaly/predict",
        json={"customers": []}
    )

    assert response.status_code == 400


def test_predict_negative_recency():
    response = client.post(
        "/anomaly/predict",
        json={
            "customers": [
                {
                    "Recency": -10,
                    "Frequency": 5,
                    "Monetary": 100
                }
            ]
        }
    )

    assert response.status_code == 422


def test_predict_invalid_customer_data():
    response = client.post(
        "/anomaly/predict",
        json={
            "customers": [
                {
                    "Recency": 10,
                    "Frequency": -5,
                    "Monetary": 100
                }
            ]
        }
    )

    assert response.status_code == 422