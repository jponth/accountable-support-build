"""The satisfaction page, where a customer rates the answer to their solved ticket."""

from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, StringConstraints
from sqlalchemy import Connection, select
from sqlalchemy.dialects.sqlite import insert

from support.api import Database
from support.schema import contacts, ratings, tickets

router = APIRouter(prefix="/api/satisfaction", tags=["satisfaction"])


class Rating(BaseModel):
    score: int
    comment: str | None


class Satisfaction(BaseModel):
    """What the customer sees, so it leaves out everything that's only for the team."""

    number: int
    subject: str
    contact_name: str
    is_solved: bool
    rating: Rating | None


class NewRating(BaseModel):
    score: Annotated[int, Field(ge=1, le=5)]
    comment: Annotated[str, StringConstraints(strip_whitespace=True, max_length=2_000)] = ""


def _find(connection: Connection, number: int) -> Satisfaction:
    row = connection.execute(
        select(
            tickets.c.number,
            tickets.c.subject,
            tickets.c.status,
            contacts.c.name.label("contact_name"),
            ratings.c.score,
            ratings.c.comment,
        )
        .select_from(
            tickets.join(contacts, tickets.c.contact_id == contacts.c.id).outerjoin(
                ratings, ratings.c.ticket_number == tickets.c.number
            )
        )
        .where(tickets.c.number == number)
    ).first()
    if row is None:
        raise HTTPException(404, "That ticket doesn't exist")
    return Satisfaction(
        number=row.number,
        subject=row.subject,
        contact_name=row.contact_name,
        is_solved=row.status == "Solved",
        rating=None if row.score is None else Rating(score=row.score, comment=row.comment),
    )


@router.get("/{number}")
def get_satisfaction(engine: Database, number: int) -> Satisfaction:
    with engine.begin() as connection:
        return _find(connection, number)


@router.put("/{number}")
def rate_ticket(engine: Database, number: int, new: NewRating) -> Satisfaction:
    """Saves the customer's rating, in place of any they gave before."""
    with engine.begin() as connection:
        if not _find(connection, number).is_solved:
            raise HTTPException(409, "Only a solved ticket can be rated")
        values = {
            "score": new.score,
            "comment": new.comment or None,
            "created_at": datetime.now(UTC),
        }
        connection.execute(
            insert(ratings)
            .values(ticket_number=number, **values)
            .on_conflict_do_update(index_elements=[ratings.c.ticket_number], set_=values)
        )
        return _find(connection, number)
