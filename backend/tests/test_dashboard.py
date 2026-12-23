from collections.abc import Iterator
from datetime import UTC, datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Connection

from support.dashboard import WEEKS, Dashboard, PriorityTimes, summarize
from support.database import connect
from support.schema import contacts, metadata, organizations, ratings, tickets

# A Wednesday.
NOW = datetime(2027, 3, 10, 12, 0, tzinfo=UTC)


@pytest.fixture
def connection(tmp_path: Path) -> Iterator[Connection]:
    """A database with a customer and no tickets."""
    engine = connect(tmp_path / "support.db")
    with engine.begin() as connection:
        metadata.create_all(connection)
        connection.execute(organizations.insert().values(id=1, name="Harbor & Pine", industry="Hospitality"))
        connection.execute(
            contacts.insert().values(
                id=1, organization_id=1, name="Sam Carter", job_title="Owner", email="sam@harbor.example"
            )
        )
        yield connection


def add(
    connection: Connection,
    created_at: datetime,
    priority: str = "Normal",
    answered: float | None = None,
    solved: float | None = None,
    score: int | None = None,
) -> None:
    """Adds a ticket answered and solved some hours after it was raised, and rated when solved."""

    def after(hours: float | None) -> datetime | None:
        return None if hours is None else created_at + timedelta(hours=hours)

    number = connection.execute(
        tickets.insert()
        .values(
            subject="Till is frozen",
            contact_id=1,
            priority=priority,
            status="New" if solved is None else "Solved",
            created_at=created_at,
            first_answered_at=after(answered),
            solved_at=after(solved),
        )
        .returning(tickets.c.number)
    ).scalar_one()
    if score is not None:
        connection.execute(
            ratings.insert().values(ticket_number=number, score=score, created_at=after(solved))
        )


def summary(connection: Connection) -> Dashboard:
    return summarize(connection, NOW, UTC)


def times(connection: Connection, priority: str) -> PriorityTimes:
    return next(row for row in summary(connection).priorities if row.priority == priority)


def test_counts_tickets_in_the_week_they_were_raised_and_solved(connection: Connection) -> None:
    sunday = datetime(2027, 3, 7, 23, 0, tzinfo=UTC)
    add(connection, sunday, answered=1, solved=2)
    add(connection, sunday + timedelta(hours=1))
    weeks = summary(connection).weeks
    assert len(weeks) == WEEKS
    assert [week.start.isoformat() for week in weeks[-2:]] == ["2027-03-01", "2027-03-08"]
    assert [(week.raised, week.solved) for week in weeks[-2:]] == [(1, 0), (1, 1)]


def test_weeks_follow_the_time_zone(connection: Connection) -> None:
    add(connection, datetime(2027, 3, 7, 23, 0, tzinfo=UTC))
    ahead = timezone(timedelta(hours=2))
    assert summarize(connection, NOW, ahead).weeks[-1].raised == 1


def test_leaves_out_older_tickets_unless_they_still_need_solving(connection: Connection) -> None:
    add(connection, NOW - timedelta(weeks=WEEKS), answered=1, solved=2, score=1)
    add(connection, NOW - timedelta(weeks=WEEKS))
    result = summary(connection)
    assert (result.raised, result.breached, result.ratings, result.unsolved) == (0, 0, 0, 1)


def test_medians_by_priority(connection: Connection) -> None:
    for answered, solved in ((1, 10), (2, 20), (9, None)):
        add(connection, NOW - timedelta(days=9), "High", answered, solved)
    high = times(connection, "High")
    assert (high.first_reply.median_hours, high.first_reply.tickets) == (2, 3)
    assert (high.solve.median_hours, high.solve.tickets) == (15, 2)
    assert times(connection, "Low").solve.median_hours is None


def test_targets_match_the_intent(connection: Connection) -> None:
    targets = {
        row.priority: (row.first_reply.target_hours, row.solve.target_hours)
        for row in summary(connection).priorities
    }
    assert list(targets) == ["Urgent", "High", "Normal", "Low"]
    assert targets == {"Urgent": (1, 4), "High": (4, 24), "Normal": (8, 72), "Low": (24, 168)}


@pytest.mark.parametrize(
    ("age", "answered", "solved", "expected"),
    [
        # Urgent: 1 hour to reply and 4 to solve.
        (48, 1, 4, (0, 0, 0)),
        (48, 1.1, 4, (1, 1, 0)),
        (48, 0.5, 4.1, (1, 0, 1)),
        (48, 2, 5, (1, 1, 1)),
        # Solved without a reply, and answered later or never.
        (48, None, 0.5, (0, 0, 0)),
        (48, 2, 0.5, (0, 0, 0)),
        # Still to do, so the clock is running.
        (0.9, None, None, (0, 0, 0)),
        (1.1, None, None, (1, 1, 0)),
        (3.9, 0.5, None, (0, 0, 0)),
        (4.1, 0.5, None, (1, 0, 1)),
    ],
)
def test_breaches(
    connection: Connection,
    age: float,
    answered: float | None,
    solved: float | None,
    expected: tuple[int, int, int],
) -> None:
    add(connection, NOW - timedelta(hours=age), "Urgent", answered, solved)
    result = summary(connection)
    assert (result.breached, result.late_first_replies, result.late_solutions) == expected
    assert sum(week.breached for week in result.weeks) == expected[0]


def test_satisfaction_is_the_average_in_the_week_of_the_rating(connection: Connection) -> None:
    add(connection, NOW - timedelta(days=7), answered=1, solved=2, score=2)
    # Raised last week and rated this week.
    add(connection, NOW - timedelta(days=5), answered=1, solved=100, score=5)
    add(connection, NOW - timedelta(days=1), answered=1, solved=2, score=4)
    result = summary(connection)
    assert [(week.ratings, week.satisfaction) for week in result.weeks[-3:]] == [(0, None), (1, 2), (2, 4.5)]
    assert result.satisfaction == pytest.approx(11 / 3)


def test_works_without_tickets(connection: Connection) -> None:
    result = summary(connection)
    assert (result.raised, result.satisfaction) == (0, None)


def test_matches_the_ticket_list(client: TestClient) -> None:
    client.post("/api/tickets", json={"subject": "Till", "message": "Frozen.", "contact_id": 1})
    dashboard: dict[str, Any] = client.get("/api/dashboard").json()
    counts = client.get("/api/tickets").json()["status_counts"]
    # The sample data is three months of tickets, so all of them are on the dashboard.
    assert dashboard["raised"] == sum(counts.values())
    assert dashboard["unsolved"] == sum(counts.values()) - counts["Solved"]
    assert sum(week["raised"] for week in dashboard["weeks"]) == dashboard["raised"]
    assert sum(week["solved"] for week in dashboard["weeks"]) == counts["Solved"]
    assert dashboard["breached"] > 0
