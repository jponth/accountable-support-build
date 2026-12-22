from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from support.database import connect
from support.main import create_app
from support.schema import PRIORITIES, STATUSES, entries


def listed(client: TestClient, **filters: Any) -> list[dict[str, Any]]:
    response = client.get("/api/tickets", params=filters)
    assert response.status_code == 200
    tickets: list[dict[str, Any]] = response.json()["tickets"]
    return tickets


def new_ticket(**values: Any) -> dict[str, Any]:
    return {"subject": "Till is frozen", "message": "It won't take cash.", "contact_id": 1, **values}


def test_lists_every_ticket_newest_first(client: TestClient) -> None:
    created = [ticket["created_at"] for ticket in listed(client)]
    assert len(created) > 140
    assert created == sorted(created, reverse=True)
    assert created[0].endswith("Z")


def test_searches_subjects_contacts_and_organizations(client: TestClient) -> None:
    client.post("/api/tickets", json=new_ticket(subject="Zebra crossing"))
    assert [ticket["subject"] for ticket in listed(client, search="zEBRa")] == ["Zebra crossing"]
    assert {ticket["contact"]["name"] for ticket in listed(client, search="priya")} == {"Priya Nair"}
    assert {ticket["organization"]["name"] for ticket in listed(client, search="harbor")} == {
        "Harbor & Pine"
    }


def test_search_matches_each_word_anywhere(client: TestClient) -> None:
    client.post("/api/tickets", json=new_ticket(subject="Zebra crossing"))
    assert len(listed(client, search="  pine   zebra ")) == 1
    assert listed(client, search="lantern zebra") == []


def test_search_ignores_accents(client: TestClient) -> None:
    client.post("/api/tickets", json=new_ticket(contact_id=23))
    expected = {"Tomás Reyes"}
    assert {ticket["contact"]["name"] for ticket in listed(client, search="tomas reyes")} == expected
    assert {ticket["contact"]["name"] for ticket in listed(client, search="TOMÁS")} == expected


def test_search_takes_wildcards_literally(client: TestClient) -> None:
    client.post("/api/tickets", json=new_ticket(subject="100% of prices are wrong"))
    assert [ticket["subject"] for ticket in listed(client, search="%")] == ["100% of prices are wrong"]
    assert listed(client, search="_") == []


def test_filters_combine(client: TestClient) -> None:
    client.post("/api/tickets", json=new_ticket(priority="Low", assignee_id=2))
    found = listed(client, status="New", priority="Low", organization_id=1, assignee=2)
    assert "Till is frozen" in [ticket["subject"] for ticket in found]
    for ticket in found:
        assert (ticket["status"], ticket["priority"]) == ("New", "Low")
        assert (ticket["organization"]["id"], ticket["assignee"]["id"]) == (1, 2)


def test_filters_to_unassigned(client: TestClient) -> None:
    found = listed(client, assignee="unassigned")
    assert found
    assert all(ticket["assignee"] is None for ticket in found)


def test_rejects_an_unknown_filter_value(client: TestClient) -> None:
    assert client.get("/api/tickets", params={"status": "Lost"}).status_code == 422


def test_status_counts_apply_the_other_filters(client: TestClient) -> None:
    result = client.get("/api/tickets", params={"priority": "High", "status": "Open"}).json()
    high = [ticket["status"] for ticket in listed(client, priority="High")]
    assert result["status_counts"] == {status: high.count(status) for status in STATUSES}
    assert len(result["tickets"]) == high.count("Open")


@pytest.mark.parametrize(("column", "order"), [("priority", PRIORITIES), ("status", STATUSES)])
def test_sorts_by_rank_not_alphabet(
    client: TestClient, column: str, order: tuple[str, ...]
) -> None:
    ranks = [order.index(ticket[column]) for ticket in listed(client, sort=column, direction="asc")]
    assert ranks == sorted(ranks)
    ranks = [order.index(ticket[column]) for ticket in listed(client, sort=column, direction="desc")]
    assert ranks == sorted(ranks, reverse=True)


def test_sorts_by_text_and_number(client: TestClient) -> None:
    client.post("/api/tickets", json=new_ticket(subject="aardvark in the lobby"))
    assert listed(client, sort="subject", direction="asc")[-1]["subject"] != "aardvark in the lobby"
    subjects = [ticket["subject"].casefold() for ticket in listed(client, sort="subject", direction="asc")]
    assert subjects == sorted(subjects)
    customers = [
        ticket["organization"]["name"]
        for ticket in listed(client, sort="customer", direction="desc")
    ]
    assert customers == sorted(customers, reverse=True, key=str.casefold)
    numbers = [ticket["number"] for ticket in listed(client, sort="number", direction="asc")]
    assert numbers == sorted(numbers)


@pytest.mark.parametrize("direction", ["asc", "desc"])
def test_unassigned_tickets_sort_last(client: TestClient, direction: str) -> None:
    assignees = [ticket["assignee"] for ticket in listed(client, sort="assignee", direction=direction)]
    names = [assignee["name"] for assignee in assignees if assignee]
    assert names == sorted(names, reverse=direction == "desc")
    assert assignees[-1] is None
    assert all(assignee is None for assignee in assignees[len(names) :])


def test_adds_a_ticket_with_the_customers_message(client: TestClient, path: Path) -> None:
    latest = max(ticket["number"] for ticket in listed(client))
    response = client.post(
        "/api/tickets", json=new_ticket(subject="  Till is frozen ", priority="Urgent", assignee_id=3)
    )
    assert response.status_code == 201
    ticket = response.json()
    assert ticket["number"] == latest + 1
    assert ticket["subject"] == "Till is frozen"
    assert ticket["status"] == "New"
    assert ticket["priority"] == "Urgent"
    assert ticket["contact"]["name"] == "Sam Carter"
    assert ticket["assignee"]["id"] == 3
    assert ticket["first_answered_at"] is None
    assert listed(client)[0] == ticket

    with connect(path).begin() as connection:
        conversation = connection.execute(
            select(entries).where(entries.c.ticket_number == ticket["number"])
        ).all()
    assert [(entry.kind, entry.body) for entry in conversation] == [("customer", "It won't take cash.")]


@pytest.mark.parametrize(
    "wrong",
    [
        {"subject": "   "},
        {"message": ""},
        {"subject": "x" * 201},
        {"contact_id": 999},
        {"assignee_id": 999},
        {"priority": "Critical"},
    ],
)
def test_rejects_an_incomplete_ticket(client: TestClient, wrong: dict[str, Any]) -> None:
    before = len(listed(client))
    assert client.post("/api/tickets", json=new_ticket(**wrong)).status_code == 422
    assert len(listed(client)) == before


def test_tickets_are_still_there_after_a_restart(path: Path) -> None:
    with TestClient(create_app(path)) as client:
        client.post("/api/tickets", json=new_ticket())
        before = listed(client)
    with TestClient(create_app(path)) as client:
        assert listed(client) == before


def test_lists_the_team_and_the_customers(client: TestClient) -> None:
    assert len(client.get("/api/team").json()) == 4
    organizations = client.get("/api/organizations").json()
    assert len(organizations) == 24
    alder = organizations[0]
    assert alder["name"] == "Alder & Finch Legal"
    assert {"Yuki Tanaka", "Edward Lyle"} == {contact["name"] for contact in alder["contacts"]}
