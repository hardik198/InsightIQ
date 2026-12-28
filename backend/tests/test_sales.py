from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_monthly_revenue():
    response = client.get("/sales/monthly-revenue")

    assert response.status_code == 200

    data = response.json()

    assert "total_months" in data
    assert "monthly_sales" in data
    assert isinstance(data["monthly_sales"], list)


def test_top_products():
    response = client.get("/sales/top-products")

    assert response.status_code == 200

    data = response.json()

    assert "total_products" in data
    assert "top_products" in data
    assert len(data["top_products"]) <= 10


def test_top_products_limit():
    response = client.get("/sales/top-products?limit=5")

    assert response.status_code == 200

    data = response.json()

    assert len(data["top_products"]) <= 5


def test_country_performance():
    response = client.get("/sales/country-performance")

    assert response.status_code == 200

    data = response.json()

    assert "total_countries" in data
    assert "country_performance" in data


def test_sales_summary():
    response = client.get("/sales/summary")

    assert response.status_code == 200

    data = response.json()

    required_fields = [
        "total_revenue",
        "total_orders",
        "total_customers",
        "total_products",
        "total_units_sold",
        "average_order_value",
        "currency",
        "first_transaction",
        "last_transaction"
    ]

    for field in required_fields:
        assert field in data

    assert data["currency"] == "GBP"
    assert data["total_revenue"] >= 0
    assert data["total_orders"] >= 0


def test_top_products_invalid_limit():
    response = client.get("/sales/top-products?limit=100")

    assert response.status_code == 422