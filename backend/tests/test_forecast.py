from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_model_metrics():
    response = client.get("/forecast/model-metrics")

    assert response.status_code == 200
    assert isinstance(response.json(), dict)


def test_next_7_days_forecast():
    response = client.get("/forecast/next-7-days")

    assert response.status_code == 200

    data = response.json()

    assert data["forecast_days"] == 7
    assert len(data["forecast"]) == 7

    for item in data["forecast"]:
        assert "Date" in item
        assert "Predicted_Revenue" in item
        assert "Lower_Estimate" in item
        assert "Upper_Estimate" in item
        assert "Interval_Width" in item


def test_actual_vs_predicted():
    response = client.get("/forecast/actual-vs-predicted")

    assert response.status_code == 200
    assert isinstance(response.json(), (dict, list))