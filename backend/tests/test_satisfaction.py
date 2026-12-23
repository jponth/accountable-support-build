from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from support.main import create_app


def find(client: TestClient, status: str, *, rated: bool) -> dict[str, Any]:
    tickets: list[dict[str, Any]] = client.get("/api/tickets", params={"status": status}).json()["tickets"]
    return next(ticket for ticket in tickets if (ticket["rating"] is not None) == rated)


def listed_rating(client: TestClient, number: int) -> Any:
    tickets = client.get("/api/tickets").json()["tickets"]
    return next(ticket["rating"] for ticket in tickets if ticket["number"] == number)


def test_shows_the_customer_only_what_they_need(client: TestClient) -> None:
    ticket = find(client, "Solved", rated=False)
    assert client.get(f"/api/satisfaction/{ticket['number']}").json() == {
        "number": ticket["number"],
        "subject": ticket["subject"],
        "contact_name": ticket["contact"]["name"],
        "is_solved": True,
        "rating": None,
    }


def test_a_rating_shows_in_the_ticket_list_and_after_a_restart(path: Path) -> None:
    with TestClient(create_app(path)) as client:
        number = find(client, "Solved", rated=False)["number"]
        response = client.put(
            f"/api/satisfaction/{number}", json={"score": 4, "comment": "  Quick answer\n"}
        )
        assert response.status_code == 200
        expected = {"score": 4, "comment": "Quick answer"}
        assert response.json()["rating"] == expected
    with TestClient(create_app(path)) as client:
        assert listed_rating(client, number) == expected


def test_a_new_rating_replaces_the_old_one(client: TestClient) -> None:
    number = find(client, "Solved", rated=True)["number"]
    before = len(client.get("/api/tickets").json()["tickets"])
    client.put(f"/api/satisfaction/{number}", json={"score": 1, "comment": "It broke again"})
    client.put(f"/api/satisfaction/{number}", json={"score": 5, "comment": "  "})
    assert listed_rating(client, number) == {"score": 5, "comment": None}
    assert len(client.get("/api/tickets").json()["tickets"]) == before


@pytest.mark.parametrize("status", ["New", "Open", "Waiting on customer"])
def test_only_a_solved_ticket_can_be_rated(client: TestClient, status: str) -> None:
    number = find(client, status, rated=False)["number"]
    assert client.get(f"/api/satisfaction/{number}").json()["is_solved"] is False
    assert client.put(f"/api/satisfaction/{number}", json={"score": 5}).status_code == 409
    assert listed_rating(client, number) is None


@pytest.mark.parametrize(
    "wrong", [{"score": 0}, {"score": 6}, {}, {"score": 3, "comment": "x" * 2_001}]
)
def test_rejects_a_wrong_rating(client: TestClient, wrong: dict[str, Any]) -> None:
    number = find(client, "Solved", rated=False)["number"]
    assert client.put(f"/api/satisfaction/{number}", json=wrong).status_code == 422
    assert listed_rating(client, number) is None


def test_there_is_no_page_for_a_missing_ticket(client: TestClient) -> None:
    assert client.get("/api/satisfaction/1").status_code == 404
    assert client.put("/api/satisfaction/1", json={"score": 5}).status_code == 404


@pytest.mark.parametrize("direction", ["asc", "desc"])
def test_sorts_by_rating_with_unrated_tickets_last(client: TestClient, direction: str) -> None:
    tickets = client.get("/api/tickets", params={"sort": "rating", "direction": direction}).json()[
        "tickets"
    ]
    scores = [ticket["rating"]["score"] for ticket in tickets if ticket["rating"]]
    assert scores == sorted(scores, reverse=direction == "desc")
    assert all(ticket["rating"] is None for ticket in tickets[len(scores) :])
