from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_customer_summary():
    response = client.get("/customer-analytics/summary")

    assert response.status_code == 200

    data = response.json()

    assert "total_customers" in data
    assert "repeat_customers" in data
    assert "one_time_customers" in data
    assert "repeat_purchase_rate" in data
    assert data["currency"] == "GBP"


def test_customer_lifetime_value():
    response = client.get("/customer-analytics/lifetime-value")

    assert response.status_code == 200

    data = response.json()

    assert "customer_lifetime_value" in data
    assert "total_customers" in data
    assert data["currency"] == "GBP"


def test_repeat_purchases():
    response = client.get("/customer-analytics/repeat-purchases")

    assert response.status_code == 200

    data = response.json()

    assert "total_customers" in data
    assert "purchase_distribution" in data
    assert "average_orders_per_customer" in data


def test_customer_retention():
    response = client.get("/customer-analytics/retention")

    assert response.status_code == 200

    data = response.json()

    assert "total_cohorts" in data
    assert "retention_data" in data


def test_purchase_frequency():
    response = client.get("/customer-analytics/purchase-frequency")

    assert response.status_code == 200

    data = response.json()

    assert "total_customers" in data
    assert "average_orders" in data
    assert "frequency_distribution" in data


def test_top_customers():
    response = client.get("/customer-analytics/top-customers")

    assert response.status_code == 200

    data = response.json()

    assert "total_customers" in data
    assert "top_customers" in data
    assert data["currency"] == "GBP"


def test_top_customers_limit():
    response = client.get("/customer-analytics/top-customers?limit=5")

    assert response.status_code == 200

    data = response.json()

    assert len(data["top_customers"]) <= 5


def test_top_customers_invalid_limit():
    response = client.get("/customer-analytics/top-customers?limit=150")

    assert response.status_code == 422