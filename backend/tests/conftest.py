from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from support.main import create_app


@pytest.fixture
def path(tmp_path: Path) -> Path:
    return tmp_path / "support.db"


@pytest.fixture
def client(path: Path) -> Iterator[TestClient]:
    with TestClient(create_app(path)) as client:
        yield client
