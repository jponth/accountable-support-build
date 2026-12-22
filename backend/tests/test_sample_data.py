"""The sample data has to look alive on every screen, and agree with itself."""

from collections import Counter, defaultdict
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest
from sqlalchemy import Connection, Table, select

from support import sample_data
from support.database import connect
from support.sample_data.generate import TARGET_HOURS
from support.schema import (
    PRIORITIES,
    STATUSES,
    articles,
    contacts,
    entries,
    metadata,
    ratings,
    team_members,
    ticket_articles,
    tickets,
)

# Early in the year and in the day, when mistakes with dates are most likely to show.
NOW = datetime(2027, 1, 1, 0, 30, tzinfo=UTC)


@pytest.fixture(scope="module")
def connection(tmp_path_factory: pytest.TempPathFactory) -> Iterator[Connection]:
    engine = connect(tmp_path_factory.mktemp("sample") / "support.db")
    with engine.begin() as connection:
        metadata.create_all(connection)
        sample_data.insert(connection, NOW)
        yield connection


def rows(connection: Connection, table: Table) -> list[Any]:
    return list(connection.execute(select(table)))


def test_has_tickets_at_every_status_and_priority(connection: Connection) -> None:
    found = rows(connection, tickets)
    assert 140 <= len(found) <= 160
    assert set(Counter(ticket.status for ticket in found)) == set(STATUSES)
    assert set(Counter(ticket.priority for ticket in found)) == set(PRIORITIES)
    assert len({ticket.subject for ticket in found}) == len(found)
    organization_ids = {contact.id: contact.organization_id for contact in rows(connection, contacts)}
    assert len({organization_ids[ticket.contact_id] for ticket in found}) == 24


def test_covers_the_past_three_months_and_never_the_future(connection: Connection) -> None:
    found = rows(connection, tickets)
    assert min(ticket.created_at for ticket in found) < NOW - timedelta(days=80)
    assert min(ticket.created_at for ticket in found) > NOW - timedelta(days=92)
    assert max(ticket.created_at for ticket in found) > NOW - timedelta(hours=1)
    for table in (entries, ratings, ticket_articles):
        assert max(row[-1] for row in rows(connection, table)) <= NOW
    assert max(article.updated_at for article in rows(connection, articles)) <= NOW


def test_ticket_numbers_go_up_with_time(connection: Connection) -> None:
    by_number = sorted(rows(connection, tickets), key=lambda ticket: ticket.number)
    created = [ticket.created_at for ticket in by_number]
    assert created == sorted(created)


def test_each_ticket_agrees_with_its_conversation(connection: Connection) -> None:
    names = {member.id: member.name for member in rows(connection, team_members)}
    conversations = defaultdict(list)
    for entry in rows(connection, entries):
        conversations[entry.ticket_number].append(entry)

    for ticket in rows(connection, tickets):
        conversation = conversations[ticket.number]
        times = [entry.created_at for entry in conversation]
        assert times == sorted(times)
        assert conversation[0].kind == "customer"
        assert conversation[0].created_at == ticket.created_at

        current: dict[str, str | None] = {"status": "New", "assignee": None}
        solved_at = None
        for entry in conversation:
            if entry.kind == "change":
                assert current.get(entry.field, entry.old_value) == entry.old_value
                assert entry.old_value != entry.new_value
                current[entry.field] = entry.new_value
                if entry.field == "status":
                    solved_at = entry.created_at if entry.new_value == "Solved" else None
            elif entry.kind != "customer":
                assert names[entry.author_id] == current["assignee"]
        assert current["status"] == ticket.status
        assert current["assignee"] == names.get(ticket.assignee_id)
        assert current.get("priority", ticket.priority) == ticket.priority
        assert solved_at == ticket.solved_at
        replies = [entry.created_at for entry in conversation if entry.kind == "reply"]
        assert ticket.first_answered_at == (replies[0] if replies else None)


def test_some_tickets_are_close_to_a_target_and_some_are_past_one(connection: Connection) -> None:
    shares = []
    for ticket in rows(connection, tickets):
        if ticket.status == "Solved":
            continue
        reply_hours, solve_hours = TARGET_HOURS[ticket.priority]
        target = solve_hours if ticket.first_answered_at else reply_hours
        shares.append((NOW - ticket.created_at) / timedelta(hours=target))
    assert sum(0.8 <= share < 1 for share in shares) >= 5
    assert sum(share >= 1 for share in shares) >= 5
    assert sum(share < 0.8 for share in shares) >= 5


def test_most_solved_tickets_are_rated_and_no_others(connection: Connection) -> None:
    solved = {ticket.number: ticket for ticket in rows(connection, tickets) if ticket.solved_at}
    rated = rows(connection, ratings)
    assert len(rated) > len(solved) * 0.7
    assert {rating.score for rating in rated} == {1, 2, 3, 4, 5}
    assert all(rating.created_at > solved[rating.ticket_number].solved_at for rating in rated)


def test_articles_are_linked_to_some_tickets(connection: Connection) -> None:
    assert len(rows(connection, articles)) == 15
    links = rows(connection, ticket_articles)
    assert len(links) >= 20
    assert len({link.article_id for link in links}) >= 10


def test_emails_use_the_reserved_domain(connection: Connection) -> None:
    emails = [contact.email for contact in rows(connection, contacts)]
    assert all(email.endswith(".example") and email.isascii() for email in emails)
    assert "sam.carter@harborandpine.example" in emails
