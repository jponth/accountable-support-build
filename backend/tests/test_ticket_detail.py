from datetime import datetime
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from support.main import create_app

MEMBER, OTHER_MEMBER = 1, 2


def add_ticket(client: TestClient, **values: Any) -> int:
    new = {"subject": "Till is frozen", "message": "It won't take cash.", "contact_id": 1, **values}
    number: int = client.post("/api/tickets", json=new).json()["number"]
    return number


def opened(client: TestClient, number: int) -> dict[str, Any]:
    response = client.get(f"/api/tickets/{number}")
    assert response.status_code == 200
    ticket: dict[str, Any] = response.json()
    return ticket


def write(client: TestClient, number: int, kind: str, body: str = "Hello") -> dict[str, Any]:
    response = client.post(f"/api/tickets/{number}/entries", json={"kind": kind, "body": body})
    assert response.status_code == 201
    ticket: dict[str, Any] = response.json()
    return ticket


def change(client: TestClient, number: int, **changes: Any) -> dict[str, Any]:
    response = client.patch(f"/api/tickets/{number}", json=changes)
    assert response.status_code == 200
    ticket: dict[str, Any] = response.json()
    return ticket


def changes_in(ticket: dict[str, Any]) -> list[tuple[str, str | None, str | None]]:
    return [
        (entry["field"], entry["old_value"], entry["new_value"])
        for entry in ticket["entries"]
        if entry["kind"] == "change"
    ]


def member_name(client: TestClient, member_id: int) -> str:
    return next(
        str(member["name"]) for member in client.get("/api/team").json() if member["id"] == member_id
    )


def test_opens_every_sample_ticket_oldest_entry_first(client: TestClient) -> None:
    for listed in client.get("/api/tickets").json()["tickets"]:
        ticket = opened(client, listed["number"])
        assert {name: ticket[name] for name in listed} == listed
        times = [datetime.fromisoformat(entry["created_at"]) for entry in ticket["entries"]]
        assert times == sorted(times)
        assert ticket["entries"][0]["kind"] == "customer"
        for entry in ticket["entries"]:
            assert (entry["author"] is None) == (entry["kind"] == "change")


def test_shows_the_customer_and_their_first_message(client: TestClient) -> None:
    ticket = opened(client, add_ticket(client))
    assert ticket["contact"]["name"] == "Sam Carter"
    assert ticket["contact_job_title"] == "Owner"
    assert ticket["contact_email"].endswith(".example")
    [entry] = ticket["entries"]
    assert (entry["kind"], entry["author"], entry["body"]) == (
        "customer",
        "Sam Carter",
        "It won't take cash.",
    )


@pytest.mark.parametrize(("number", "status"), [("999999", 404), ("abc", 422), ("9" * 30, 422)])
def test_a_ticket_that_does_not_exist(client: TestClient, number: str, status: int) -> None:
    address = f"/api/tickets/{number}"
    assert client.get(address).status_code == status
    assert client.patch(address, json={"status": "Open"}).status_code == status
    entry = {"kind": "customer", "body": "Hello"}
    assert client.post(f"{address}/entries", json=entry).status_code == status


def test_the_first_reply_sets_when_it_was_first_answered(client: TestClient) -> None:
    number = add_ticket(client, assignee_id=MEMBER)
    assert write(client, number, "note")["first_answered_at"] is None
    assert write(client, number, "customer")["first_answered_at"] is None

    ticket = write(client, number, "reply", "  Try turning it off.\n\nRosa ")
    reply = ticket["entries"][-1]
    assert (reply["kind"], reply["body"]) == ("reply", "Try turning it off.\n\nRosa")
    assert ticket["first_answered_at"] == reply["created_at"]
    assert write(client, number, "reply")["first_answered_at"] == reply["created_at"]


def test_the_team_writes_as_the_assignee_at_the_time(client: TestClient) -> None:
    number = add_ticket(client, assignee_id=MEMBER)
    write(client, number, "reply")
    change(client, number, assignee_id=OTHER_MEMBER)
    write(client, number, "note")
    ticket = write(client, number, "customer")
    authors = [entry["author"] for entry in ticket["entries"] if entry["kind"] != "change"]
    assert authors == [
        "Sam Carter",
        member_name(client, MEMBER),
        member_name(client, OTHER_MEMBER),
        "Sam Carter",
    ]


def test_replies_and_notes_need_an_assignee(client: TestClient) -> None:
    number = add_ticket(client)
    for kind in ("reply", "note"):
        response = client.post(f"/api/tickets/{number}/entries", json={"kind": kind, "body": "Hello"})
        assert response.status_code == 409
    assert len(opened(client, number)["entries"]) == 1
    assert len(write(client, number, "customer")["entries"]) == 2


@pytest.mark.parametrize(
    "wrong", [{"body": "  "}, {"kind": "change"}, {"kind": "email"}, {"body": "x" * 20_001}]
)
def test_rejects_a_wrong_entry(client: TestClient, wrong: dict[str, str]) -> None:
    number = add_ticket(client, assignee_id=MEMBER)
    entry = {"kind": "reply", "body": "Hello", **wrong}
    assert client.post(f"/api/tickets/{number}/entries", json=entry).status_code == 422
    assert len(opened(client, number)["entries"]) == 1


def test_records_every_change(client: TestClient) -> None:
    number = add_ticket(client)
    first, second = member_name(client, MEMBER), member_name(client, OTHER_MEMBER)
    change(client, number, assignee_id=MEMBER)
    change(client, number, assignee_id=OTHER_MEMBER, priority="Urgent", status="Open")
    ticket = change(client, number, assignee_id=None)
    assert changes_in(ticket) == [
        ("assignee", None, first),
        ("assignee", first, second),
        ("priority", "Normal", "Urgent"),
        ("status", "New", "Open"),
        ("assignee", second, None),
    ]
    assert (ticket["status"], ticket["priority"], ticket["assignee"]) == ("Open", "Urgent", None)


def test_leaves_no_entry_when_nothing_is_different(client: TestClient) -> None:
    number = add_ticket(client, assignee_id=MEMBER)
    before = opened(client, number)
    same = {"status": "New", "priority": "Normal", "assignee_id": MEMBER}
    assert change(client, number, **same) == before
    assert change(client, number) == before


def test_solving_and_reopening_sets_and_clears_when_it_was_solved(client: TestClient) -> None:
    number = add_ticket(client)
    solved = change(client, number, status="Solved")
    assert solved["solved_at"] == solved["entries"][-1]["created_at"]
    assert change(client, number, status="Solved")["solved_at"] == solved["solved_at"]
    assert change(client, number, status="Open")["solved_at"] is None


@pytest.mark.parametrize(
    "wrong", [{"status": "Lost"}, {"priority": "Critical"}, {"status": "Open", "assignee_id": 999}]
)
def test_a_wrong_change_changes_nothing(client: TestClient, wrong: dict[str, Any]) -> None:
    number = add_ticket(client)
    before = opened(client, number)
    assert client.patch(f"/api/tickets/{number}", json=wrong).status_code == 422
    assert opened(client, number) == before


def test_everything_is_still_there_after_a_restart(path: Path) -> None:
    with TestClient(create_app(path)) as client:
        number = add_ticket(client, assignee_id=MEMBER)
        write(client, number, "reply")
        before = change(client, number, status="Solved")
    with TestClient(create_app(path)) as client:
        assert opened(client, number) == before
