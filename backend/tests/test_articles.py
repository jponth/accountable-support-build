from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from support.main import create_app


def text(**values: str) -> dict[str, str]:
    return {"title": "Clean the zebra", "category": "Animals", "body": "Use a soft brush.", **values}


def add(client: TestClient, **values: str) -> dict[str, Any]:
    response = client.post("/api/articles", json=text(**values))
    assert response.status_code == 201
    article: dict[str, Any] = response.json()
    return article


def titles(client: TestClient, search: str = "") -> list[str]:
    response = client.get("/api/articles", params={"search": search})
    assert response.status_code == 200
    return [article["title"] for article in response.json()]


def new_ticket(client: TestClient) -> int:
    ticket = {"subject": "Till is frozen", "message": "It won't take cash.", "contact_id": 1}
    number: int = client.post("/api/tickets", json=ticket).json()["number"]
    return number


def test_lists_the_sample_articles_by_title(client: TestClient) -> None:
    found = titles(client)
    assert len(found) >= 15
    assert found == sorted(found, key=str.casefold)


def test_searches_titles_categories_and_bodies(client: TestClient) -> None:
    add(client)
    for search in ("ZEBRA", "animals", "soft brush", "  brush   zebra "):
        assert titles(client, search) == ["Clean the zebra"]
    assert titles(client, "zebra wifi") == []


def test_search_ignores_accents_and_takes_wildcards_literally(client: TestClient) -> None:
    add(client, title="Set up the café till", body="Give 100% of staff a sign-in.")
    assert titles(client, "cafe till") == ["Set up the café till"]
    assert titles(client, "100%") == ["Set up the café till"]


def test_search_puts_title_matches_first(client: TestClient) -> None:
    add(client, title="A guide to stripes", body="Ask the zebra.")
    add(client)
    assert titles(client, "zebra") == ["Clean the zebra", "A guide to stripes"]


def test_an_added_article_survives_a_restart(client: TestClient, path: Path) -> None:
    added = add(client, title="  Clean the zebra ")
    assert added["title"] == "Clean the zebra"
    assert (added["ticket_count"], added["tickets"]) == (0, [])
    with TestClient(create_app(path)) as restarted:
        assert restarted.get(f"/api/articles/{added['id']}").json() == added


def test_edits_an_article(client: TestClient) -> None:
    added = add(client)
    edited = client.put(f"/api/articles/{added['id']}", json=text(body="Use a sponge.")).json()
    assert edited["body"] == "Use a sponge."
    assert edited["created_at"] == added["created_at"]
    assert edited["updated_at"] > added["updated_at"]
    assert client.get(f"/api/articles/{added['id']}").json() == edited


@pytest.mark.parametrize("field", ["title", "category", "body"])
def test_rejects_blank_text(client: TestClient, field: str) -> None:
    assert client.post("/api/articles", json=text(**{field: "  "})).status_code == 422
    assert client.put("/api/articles/1", json=text(**{field: ""})).status_code == 422


def test_a_category_keeps_the_spelling_already_in_use(client: TestClient) -> None:
    first = add(client)
    assert add(client, category="animals")["category"] == "Animals"
    # The other article still uses the old spelling.
    renamed = client.put(f"/api/articles/{first['id']}", json=text(category="ANIMALS")).json()
    assert renamed["category"] == "Animals"


def test_the_only_article_in_a_category_can_respell_it(client: TestClient) -> None:
    article = add(client)
    edited = client.put(f"/api/articles/{article['id']}", json=text(category="ANIMALS")).json()
    assert edited["category"] == "ANIMALS"


def test_links_an_article_to_a_ticket_and_unlinks_it(client: TestClient) -> None:
    article = add(client)
    number = new_ticket(client)
    address = f"/api/tickets/{number}/articles"
    assert client.get(address).json() == []

    # The second time changes nothing.
    for _ in range(2):
        linked = client.put(f"{address}/{article['id']}").json()
        assert [(found["id"], found["ticket_count"]) for found in linked] == [(article["id"], 1)]
    assert client.get(address).json() == linked
    shown = client.get(f"/api/articles/{article['id']}").json()
    assert [ticket["number"] for ticket in shown["tickets"]] == [number]

    assert client.delete(f"{address}/{article['id']}").json() == []
    assert client.get(f"/api/articles/{article['id']}").json()["tickets"] == []


def test_the_ticket_count_matches_the_linked_tickets(client: TestClient) -> None:
    counts = [article["ticket_count"] for article in client.get("/api/articles").json()]
    assert sum(counts) > 0
    for article in client.get("/api/articles").json():
        shown = client.get(f"/api/articles/{article['id']}").json()
        assert len(shown["tickets"]) == article["ticket_count"]
        created = [ticket["created_at"] for ticket in shown["tickets"]]
        assert created == sorted(created, reverse=True)


def test_answers_404_for_what_does_not_exist(client: TestClient) -> None:
    assert client.get("/api/articles/999").status_code == 404
    assert client.put("/api/articles/999", json=text()).status_code == 404
    assert client.get("/api/tickets/1/articles").status_code == 404
    assert client.put("/api/tickets/1/articles/1").status_code == 404
    assert client.put(f"/api/tickets/{new_ticket(client)}/articles/999").status_code == 404
    assert client.delete("/api/tickets/1/articles/1").status_code == 404
