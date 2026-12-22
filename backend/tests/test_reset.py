import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from support import reset, sample_data
from support.database import reset_database
from support.main import create_app


def subjects(path: Path) -> list[str]:
    with TestClient(create_app(path)) as client:
        return [ticket["subject"] for ticket in client.get("/api/tickets").json()["tickets"]]


@pytest.fixture
def changed(path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """A database with one ticket more than the sample data."""
    with TestClient(create_app(path)) as client:
        client.post("/api/tickets", json={"subject": "Mine", "message": "Hello", "contact_id": 1})
    monkeypatch.setenv("SUPPORT_DB", str(path))
    monkeypatch.setattr(sys, "argv", ["reset"])
    return path


@pytest.mark.parametrize(("answer", "is_kept"), [("n", True), ("", True), ("y", False), ("YES", False)])
def test_asks_before_resetting(
    changed: Path, monkeypatch: pytest.MonkeyPatch, answer: str, is_kept: bool
) -> None:
    monkeypatch.setattr("builtins.input", lambda _question: answer)
    assert reset.main() == 0
    assert ("Mine" in subjects(changed)) is is_kept
    assert len(subjects(changed)) > 140


def test_a_failed_reset_changes_nothing(changed: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    def fail(*_args: object, **_kwargs: object) -> None:
        raise RuntimeError("Out of paper")

    with monkeypatch.context() as patch:
        patch.setattr(sample_data, "insert", fail)
        with pytest.raises(RuntimeError):
            reset_database(changed)
    assert "Mine" in subjects(changed)
