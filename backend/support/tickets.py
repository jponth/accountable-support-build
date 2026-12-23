"""The ticket list, and adding a ticket."""

from datetime import UTC, datetime
from typing import Annotated, Any, Literal

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, StringConstraints
from sqlalchemy import ColumnElement, Select, case, func, not_, or_, select

from support.api import Database
from support.database import fold
from support.schema import (
    PRIORITIES,
    STATUSES,
    Priority,
    Status,
    contacts,
    entries,
    organizations,
    ratings,
    team_members,
    tickets,
)
from support.sla import (
    Sla,
    first_reply_running_due,
    is_breached,
    solve_running_due,
    to_sla,
)

router = APIRouter(prefix="/api/tickets", tags=["tickets"])

SortColumn = Literal[
    "number",
    "subject",
    "customer",
    "priority",
    "status",
    "first_reply",
    "solve",
    "assignee",
    "rating",
    "created_at",
]


class TicketContact(BaseModel):
    id: int
    name: str


class TicketOrganization(BaseModel):
    id: int
    name: str


class TicketAssignee(BaseModel):
    id: int
    name: str


class TicketRating(BaseModel):
    score: int
    comment: str | None


class Ticket(BaseModel):
    number: int
    subject: str
    contact: TicketContact
    organization: TicketOrganization
    priority: Priority
    status: Status
    assignee: TicketAssignee | None
    created_at: datetime
    first_answered_at: datetime | None
    solved_at: datetime | None
    sla: Sla
    rating: TicketRating | None


class TicketList(BaseModel):
    tickets: list[Ticket]
    # How many tickets there are at each status with every other filter applied.
    status_counts: dict[Status, int]


class TicketFilters(BaseModel):
    search: str = ""
    status: Status | None = None
    priority: Priority | None = None
    organization_id: int | None = None
    assignee: int | Literal["unassigned"] | None = None
    # Past the target for the first reply or for solving it, including solved tickets.
    breached: bool | None = None
    sort: SortColumn = "created_at"
    direction: Literal["asc", "desc"] = "desc"


class NewTicket(BaseModel):
    subject: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)
    ]
    message: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=20_000)
    ]
    contact_id: int
    priority: Priority = "Normal"
    assignee_id: int | None = None


TICKET_JOIN = (
    tickets.join(contacts, tickets.c.contact_id == contacts.c.id)
    .join(organizations, contacts.c.organization_id == organizations.c.id)
    .outerjoin(team_members, tickets.c.assignee_id == team_members.c.id)
    .outerjoin(ratings, tickets.c.number == ratings.c.ticket_number)
)


def select_tickets() -> Select[Any]:
    """Tickets with the names of their customer and assignee, and their rating, for `to_ticket`."""
    return select(
        tickets,
        contacts.c.name.label("contact_name"),
        organizations.c.id.label("organization_id"),
        organizations.c.name.label("organization_name"),
        team_members.c.name.label("assignee_name"),
        ratings.c.score.label("rating_score"),
        ratings.c.comment.label("rating_comment"),
    ).select_from(TICKET_JOIN)


def to_ticket(row: Any) -> Ticket:
    return Ticket(
        number=row.number,
        subject=row.subject,
        contact=TicketContact(id=row.contact_id, name=row.contact_name),
        organization=TicketOrganization(id=row.organization_id, name=row.organization_name),
        priority=row.priority,
        status=row.status,
        assignee=(
            None
            if row.assignee_id is None
            else TicketAssignee(id=row.assignee_id, name=row.assignee_name)
        ),
        created_at=row.created_at,
        first_answered_at=row.first_answered_at,
        solved_at=row.solved_at,
        sla=to_sla(row.priority, row.created_at, row.first_answered_at, row.solved_at),
        rating=(
            None
            if row.rating_score is None
            else TicketRating(score=row.rating_score, comment=row.rating_comment)
        ),
    )


def _conditions(filters: TicketFilters) -> list[ColumnElement[bool]]:
    """Every filter except the status, which the counts by status leave out."""
    conditions: list[ColumnElement[bool]] = [
        # Each word can match a different column, so "harbor booking" finds the booking
        # tickets from Harbor & Pine.
        or_(
            *(
                func.fold(column).contains(word, autoescape=True)
                for column in (tickets.c.subject, contacts.c.name, organizations.c.name)
            )
        )
        for word in (fold(filters.search) or "").split()
    ]
    if filters.priority is not None:
        conditions.append(tickets.c.priority == filters.priority)
    if filters.organization_id is not None:
        conditions.append(organizations.c.id == filters.organization_id)
    if filters.assignee == "unassigned":
        conditions.append(tickets.c.assignee_id.is_(None))
    elif filters.assignee is not None:
        conditions.append(tickets.c.assignee_id == filters.assignee)
    if filters.breached is not None:
        breached = is_breached(datetime.now(UTC))
        conditions.append(breached if filters.breached else not_(breached))
    return conditions


def _rank(column: ColumnElement[str], values: tuple[str, ...]) -> ColumnElement[int]:
    return case({value: rank for rank, value in enumerate(values)}, value=column)


SORT_KEYS: dict[SortColumn, tuple[ColumnElement[Any], ...]] = {
    "number": (tickets.c.number,),
    "subject": (func.fold(tickets.c.subject),),
    "customer": (func.fold(organizations.c.name), func.fold(contacts.c.name)),
    "priority": (_rank(tickets.c.priority, PRIORITIES),),
    "status": (_rank(tickets.c.status, STATUSES),),
    # By the time left. Clocks that have stopped go last in both directions.
    "first_reply": (first_reply_running_due,),
    "solve": (solve_running_due,),
    "assignee": (func.fold(team_members.c.name),),
    "rating": (ratings.c.score,),
    "created_at": (tickets.c.created_at,),
}


@router.get("")
def list_tickets(engine: Database, filters: Annotated[TicketFilters, Query()]) -> TicketList:
    conditions = _conditions(filters)
    listed = select_tickets().where(*conditions)
    if filters.status is not None:
        listed = listed.where(tickets.c.status == filters.status)
    descending = filters.direction == "desc"
    for key in SORT_KEYS[filters.sort]:
        # Unassigned and unrated tickets go last in both directions.
        listed = listed.order_by((key.desc() if descending else key.asc()).nulls_last())
    listed = listed.order_by(tickets.c.number.desc())

    counts = (
        select(tickets.c.status, func.count())
        .select_from(TICKET_JOIN)
        .where(*conditions)
        .group_by(tickets.c.status)
    )
    with engine.begin() as connection:
        found = [to_ticket(row) for row in connection.execute(listed)]
        by_status = {row[0]: row[1] for row in connection.execute(counts)}
    return TicketList(
        tickets=found, status_counts={status: by_status.get(status, 0) for status in STATUSES}
    )


@router.post("", status_code=201)
def add_ticket(engine: Database, new: NewTicket) -> Ticket:
    """Adds a ticket on behalf of a customer, whose message starts the conversation."""
    now = datetime.now(UTC)
    with engine.begin() as connection:
        if (
            connection.execute(select(contacts.c.id).where(contacts.c.id == new.contact_id)).first()
            is None
        ):
            raise HTTPException(422, "That customer doesn't exist")
        if (
            new.assignee_id is not None
            and connection.execute(
                select(team_members.c.id).where(team_members.c.id == new.assignee_id)
            ).first()
            is None
        ):
            raise HTTPException(422, "That team member doesn't exist")
        number = connection.execute(
            tickets.insert()
            .values(
                subject=new.subject,
                contact_id=new.contact_id,
                priority=new.priority,
                status="New",
                assignee_id=new.assignee_id,
                created_at=now,
            )
            .returning(tickets.c.number)
        ).scalar_one()
        connection.execute(
            entries.insert().values(
                ticket_number=number, kind="customer", body=new.message, created_at=now
            )
        )
        return to_ticket(
            connection.execute(select_tickets().where(tickets.c.number == number)).one()
        )
