from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from support.database import connect
from support.schema import STATUSES, Priority, tickets
from support.sla import to_sla

CREATED = datetime(2027, 1, 1, 9, tzinfo=UTC)


def hours(number: float) -> timedelta:
    return timedelta(hours=number)


@pytest.mark.parametrize(
    ("priority", "first_reply", "solve"),
    [("Urgent", 1, 4), ("High", 4, 24), ("Normal", 8, 72), ("Low", 24, 168)],
)
def test_each_priority_has_its_targets(priority: Priority, first_reply: int, solve: int) -> None:
    sla = to_sla(priority, CREATED, None, None)
    assert sla.first_reply.due_at == CREATED + hours(first_reply)
    assert sla.solve.due_at == CREATED + hours(solve)
    assert sla.first_reply.close_at == CREATED + hours(first_reply * 0.8)
    assert sla.solve.close_at == CREATED + hours(solve * 0.8)


@pytest.mark.parametrize(
    ("answered", "solved", "reply_stopped"),
    [(None, None, None), (2, None, 2), (2, 5, 2), (None, 5, 5), (6, 5, 5)],
)
def test_clocks_stop_at_the_reply_and_the_solution(
    answered: int | None, solved: int | None, reply_stopped: int | None
) -> None:
    def at(number: int | None) -> datetime | None:
        return None if number is None else CREATED + hours(number)

    sla = to_sla("Normal", CREATED, at(answered), at(solved))
    assert sla.first_reply.stopped_at == at(reply_stopped)
    assert sla.solve.stopped_at == at(solved)


def listed(client: TestClient, **filters: Any) -> list[dict[str, Any]]:
    response = client.get("/api/tickets", params=filters)
    assert response.status_code == 200
    found: list[dict[str, Any]] = response.json()["tickets"]
    return found


def was_late(ticket: dict[str, Any], now: datetime) -> bool:
    return any(
        datetime.fromisoformat(target["stopped_at"] or now.isoformat())
        > datetime.fromisoformat(target["due_at"])
        for target in ticket["sla"].values()
    )


def test_breached_filter_matches_each_tickets_clocks(client: TestClient) -> None:
    now = datetime.now(UTC)
    late = {ticket["number"] for ticket in listed(client) if was_late(ticket, now)}
    breached = listed(client, breached=True)
    assert {ticket["number"] for ticket in breached} == late
    assert {ticket["status"] for ticket in breached} == set(STATUSES)
    met = {ticket["number"] for ticket in listed(client, breached=False)}
    assert met == {ticket["number"] for ticket in listed(client)} - late
    assert met


@pytest.mark.parametrize(
    ("priority", "age", "answered", "solved", "breached"),
    [
        ("Urgent", 0.98, None, None, False),
        ("Urgent", 1.02, None, None, True),
        ("Urgent", 3.98, 0.5, None, False),
        ("Urgent", 4.02, 0.5, None, True),
        ("Low", 100, 23, None, False),
        ("Low", 100, 25, None, True),
        ("High", 500, 3, 23, False),
        ("High", 500, 3, 25, True),
        # Solved without a reply, before and after the reply was due.
        ("High", 500, None, 3, False),
        ("High", 500, None, 5, True),
        ("High", 500, 5, 3, False),
    ],
)
def test_filters_to_breached_tickets(
    client: TestClient,
    path: Path,
    priority: Priority,
    age: float,
    answered: float | None,
    solved: float | None,
    breached: bool,
) -> None:
    created = datetime.now(UTC) - hours(age)
    with connect(path).begin() as connection:
        connection.execute(
            tickets.insert().values(
                subject="Zebra crossing",
                contact_id=1,
                priority=priority,
                status="Open" if solved is None else "Solved",
                created_at=created,
                first_answered_at=None if answered is None else created + hours(answered),
                solved_at=None if solved is None else created + hours(solved),
            )
        )
    assert len(listed(client, search="zebra", breached=True)) == breached
    assert len(listed(client, search="zebra", breached=False)) == (not breached)


def test_status_counts_apply_the_breached_filter(client: TestClient) -> None:
    result = client.get("/api/tickets", params={"breached": True, "status": "Open"}).json()
    statuses = [ticket["status"] for ticket in listed(client, breached=True)]
    assert result["status_counts"] == {status: statuses.count(status) for status in STATUSES}
    assert len(result["tickets"]) == statuses.count("Open")


@pytest.mark.parametrize("column", ["first_reply", "solve"])
@pytest.mark.parametrize("direction", ["asc", "desc"])
def test_sorts_by_time_left_with_stopped_clocks_last(
    client: TestClient, column: str, direction: str
) -> None:
    clocks = [ticket["sla"][column] for ticket in listed(client, sort=column, direction=direction)]
    due = [datetime.fromisoformat(clock["due_at"]) for clock in clocks if not clock["stopped_at"]]
    assert due
    assert due == sorted(due, reverse=direction == "desc")
    assert all(clock["stopped_at"] for clock in clocks[len(due) :])
