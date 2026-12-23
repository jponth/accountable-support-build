"""The knowledge base: writing and finding help articles, and linking them to tickets."""

from datetime import UTC, datetime
from typing import Annotated, Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, StringConstraints
from sqlalchemy import Connection, Select, and_, case, func, or_, select
from sqlalchemy.dialects.sqlite import insert

from support.api import Database
from support.database import fold
from support.schema import articles, ticket_articles, tickets
from support.tickets import Ticket, select_tickets, to_ticket

router = APIRouter(prefix="/api", tags=["knowledge base"])


class Article(BaseModel):
    id: int
    title: str
    category: str
    body: str
    created_at: datetime
    updated_at: datetime
    # How many tickets it's linked to.
    ticket_count: int


class ArticleWithTickets(Article):
    tickets: list[Ticket]


class ArticleText(BaseModel):
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
    category: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
    body: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50_000)]


def _select_articles() -> Select[Any]:
    ticket_count = (
        select(func.count())
        .where(ticket_articles.c.article_id == articles.c.id)
        .correlate(articles)
        .scalar_subquery()
        .label("ticket_count")
    )
    return select(articles, ticket_count)


def _to_article(row: Any) -> Article:
    return Article.model_validate(dict(row._mapping))


def _article_with_tickets(connection: Connection, article_id: int) -> ArticleWithTickets:
    row = connection.execute(_select_articles().where(articles.c.id == article_id)).first()
    if row is None:
        raise HTTPException(404, "That article doesn't exist")
    linked = (
        select_tickets()
        .where(
            tickets.c.number.in_(
                select(ticket_articles.c.ticket_number).where(
                    ticket_articles.c.article_id == article_id
                )
            )
        )
        .order_by(tickets.c.created_at.desc(), tickets.c.number.desc())
    )
    return ArticleWithTickets(
        **dict(row._mapping), tickets=[to_ticket(ticket) for ticket in connection.execute(linked)]
    )


def _known_category(connection: Connection, category: str, article_id: int | None = None) -> str:
    """The category as other articles already spell it, so "networks" joins "Networks"."""
    query = select(articles.c.category).where(func.fold(articles.c.category) == fold(category))
    if article_id is not None:
        query = query.where(articles.c.id != article_id)
    return connection.execute(query.limit(1)).scalar() or category


@router.get("/articles")
def list_articles(engine: Database, search: str = "") -> list[Article]:
    """Articles with every word of the search somewhere in them, title matches first."""
    words = (fold(search) or "").split()
    in_title = [func.fold(articles.c.title).contains(word, autoescape=True) for word in words]
    query = _select_articles()
    for word, title_match in zip(words, in_title, strict=True):
        query = query.where(
            or_(
                title_match,
                func.fold(articles.c.category).contains(word, autoescape=True),
                func.fold(articles.c.body).contains(word, autoescape=True),
            )
        )
    if in_title:
        query = query.order_by(case((and_(*in_title), 0), else_=1))
    query = query.order_by(func.fold(articles.c.title), articles.c.id)
    with engine.begin() as connection:
        return [_to_article(row) for row in connection.execute(query)]


@router.post("/articles", status_code=201)
def add_article(engine: Database, new: ArticleText) -> ArticleWithTickets:
    now = datetime.now(UTC)
    with engine.begin() as connection:
        article_id = connection.execute(
            articles.insert()
            .values(
                title=new.title,
                category=_known_category(connection, new.category),
                body=new.body,
                created_at=now,
                updated_at=now,
            )
            .returning(articles.c.id)
        ).scalar_one()
        return _article_with_tickets(connection, article_id)


@router.get("/articles/{article_id}")
def get_article(engine: Database, article_id: int) -> ArticleWithTickets:
    with engine.begin() as connection:
        return _article_with_tickets(connection, article_id)


@router.put("/articles/{article_id}")
def edit_article(engine: Database, article_id: int, text: ArticleText) -> ArticleWithTickets:
    with engine.begin() as connection:
        connection.execute(
            articles.update()
            .where(articles.c.id == article_id)
            .values(
                title=text.title,
                category=_known_category(connection, text.category, article_id),
                body=text.body,
                updated_at=datetime.now(UTC),
            )
        )
        return _article_with_tickets(connection, article_id)


def _linked_articles(connection: Connection, number: int) -> list[Article]:
    query = (
        _select_articles()
        .join(ticket_articles, ticket_articles.c.article_id == articles.c.id)
        .where(ticket_articles.c.ticket_number == number)
        .order_by(ticket_articles.c.linked_at, articles.c.id)
    )
    return [_to_article(row) for row in connection.execute(query)]


def _check_ticket(connection: Connection, number: int) -> None:
    if connection.execute(select(tickets.c.number).where(tickets.c.number == number)).first() is None:
        raise HTTPException(404, "That ticket doesn't exist")


@router.get("/tickets/{number}/articles")
def list_linked_articles(engine: Database, number: int) -> list[Article]:
    """The articles linked to a ticket, in the order they were linked."""
    with engine.begin() as connection:
        _check_ticket(connection, number)
        return _linked_articles(connection, number)


@router.put("/tickets/{number}/articles/{article_id}")
def link_article(engine: Database, number: int, article_id: int) -> list[Article]:
    """Links an article to a ticket. Linking it again changes nothing."""
    with engine.begin() as connection:
        _check_ticket(connection, number)
        if connection.execute(select(articles.c.id).where(articles.c.id == article_id)).first() is None:
            raise HTTPException(404, "That article doesn't exist")
        connection.execute(
            insert(ticket_articles)
            .values(ticket_number=number, article_id=article_id, linked_at=datetime.now(UTC))
            .on_conflict_do_nothing()
        )
        return _linked_articles(connection, number)


@router.delete("/tickets/{number}/articles/{article_id}")
def unlink_article(engine: Database, number: int, article_id: int) -> list[Article]:
    with engine.begin() as connection:
        _check_ticket(connection, number)
        connection.execute(
            ticket_articles.delete().where(
                ticket_articles.c.ticket_number == number,
                ticket_articles.c.article_id == article_id,
            )
        )
        return _linked_articles(connection, number)
