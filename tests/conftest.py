import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app import server, warehouse  # noqa: E402


@pytest.fixture(scope="session")
def shop():
    return warehouse.Warehouse()


@pytest.fixture
def site(shop, monkeypatch):
    monkeypatch.setenv("RATE_LIMITS", "off")
    return server.create_app(shop).test_client()


@pytest.fixture
def busy_site(shop, monkeypatch):
    monkeypatch.delenv("RATE_LIMITS", raising=False)
    return server.create_app(shop).test_client()
