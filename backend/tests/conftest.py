from types import SimpleNamespace

import pytest
from app.main import app
from app.routers.auth import get_current_user


@pytest.fixture(autouse=True)
def override_authentication():
    test_user = SimpleNamespace(
        id=1,
        full_name="Test User",
        email="test@example.com",
        role="admin",
        is_active=True,
    )

    app.dependency_overrides[get_current_user] = lambda: test_user

    yield

    app.dependency_overrides.clear()
