"""One ticket with its conversation, and everything the team can do to it."""

from datetime import UTC, datetime
from typing import Annotated, Any, Literal

from fastapi import APIRouter, HTTPException, Path
from pydantic import BaseModel, StringConstraints
from sqlalchemy import Connection, func, select, update

from support.api import Database
from support.schema import (
    ChangedField,
    EntryKind,
    Priority,
    Status,
    contacts,
    entries,
    team_members,
    tickets,
)
from support.tickets import Ticket, select_tickets, to_ticket

router = APIRouter(prefix="/api/tickets/{number}", tags=["ticket detail"])

# The upper limit is the largest whole number SQLite can hold.
TicketNumber = Annotated[int, Path(ge=1, le=2**63 - 1)]


class Entry(BaseModel):
    id: int
    kind: EntryKind
    # Who wrote it: the customer or a team member. Null for a change.
    author: str | None
    body: str | None
    field: ChangedField | None
    old_value: str | None
    new_value: str | None
    created_at: datetime


class TicketDetail(Ticket):
    contact_job_title: str
    contact_email: str
    # The conversation, oldest first.
    entries: list[Entry]


class NewEntry(BaseModel):
    kind: Literal["customer", "reply", "note"]
    body: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=20_000)
    ]


class TicketChanges(BaseModel):
    """What to change. Anything left out stays as it is."""

    status: Status | None = None
    priority: Priority | None = None
    # Null unassigns the ticket, so leaving this out is different from sending null.
    assignee_id: int | None = None


def _find_ticket(connection: Connection, number: int) -> Any:
    row = connection.execute(select_tickets().where(tickets.c.number == number)).first()
    if row is None:
        raise HTTPException(404, "That ticket doesn't exist")
    return row


def _detail(connection: Connection, number: int) -> TicketDetail:
    ticket = to_ticket(_find_ticket(connection, number))
    contact = connection.execute(select(contacts).where(contacts.c.id == ticket.contact.id)).one()
    conversation = connection.execute(
        select(entries, team_members.c.name.label("member_name"))
        .select_from(entries.outerjoin(team_members, entries.c.author_id == team_members.c.id))
        .where(entries.c.ticket_number == number)
        .order_by(entries.c.created_at, entries.c.id)
    )
    return TicketDetail(
        **ticket.model_dump(),
        contact_job_title=contact.job_title,
        contact_email=contact.email,
        entries=[
            Entry(
                id=row.id,
                kind=row.kind,
                author=contact.name if row.kind == "customer" else row.member_name,
                body=row.body,
                field=row.field,
                old_value=row.old_value,
                new_value=row.new_value,
                created_at=row.created_at,
            )
            for row in conversation
        ],
    )


@router.get("")
def get_ticket(engine: Database, number: TicketNumber) -> TicketDetail:
    with engine.begin() as connection:
        return _detail(connection, number)


@router.post("/entries", status_code=201)
def add_entry(engine: Database, number: TicketNumber, new: NewEntry) -> TicketDetail:
    """Adds a reply, an internal note or the customer's answer to the conversation."""
    now = datetime.now(UTC)
    with engine.begin() as connection:
        ticket = _find_ticket(connection, number)
        # The team writes as the ticket's assignee, since there's no sign-in.
        author_id = None if new.kind == "customer" else ticket.assignee_id
        if new.kind != "customer" and author_id is None:
            raise HTTPException(409, "Choose an assignee first, to write as")
        connection.execute(
            entries.insert().values(
                ticket_number=number, kind=new.kind, author_id=author_id, body=new.body, created_at=now
            )
        )
        if new.kind == "reply":
            connection.execute(
                update(tickets)
                .where(tickets.c.number == number)
                .values(first_answered_at=func.coalesce(tickets.c.first_answered_at, now))
            )
        return _detail(connection, number)


@router.patch("")
def change_ticket(engine: Database, number: TicketNumber, changes: TicketChanges) -> TicketDetail:
    """Changes the status, priority or assignee, with an entry for each one that's different."""
    now = datetime.now(UTC)
    with engine.begin() as connection:
        ticket = _find_ticket(connection, number)
        values: dict[str, Any] = {}
        changed: list[tuple[ChangedField, str | None, str | None]] = []

        if "assignee_id" in changes.model_fields_set and changes.assignee_id != ticket.assignee_id:
            name = connection.execute(
                select(team_members.c.name).where(team_members.c.id == changes.assignee_id)
            ).scalar()
            if name is None and changes.assignee_id is not None:
                raise HTTPException(422, "That team member doesn't exist")
            values["assignee_id"] = changes.assignee_id
            changed.append(("assignee", ticket.assignee_name, name))
        if changes.priority is not None and changes.priority != ticket.priority:
            values["priority"] = changes.priority
            changed.append(("priority", ticket.priority, changes.priority))
        if changes.status is not None and changes.status != ticket.status:
            values["status"] = changes.status
            # Reopening a ticket means it isn't solved any more.
            values["solved_at"] = now if changes.status == "Solved" else None
            changed.append(("status", ticket.status, changes.status))

        if changed:
            connection.execute(update(tickets).where(tickets.c.number == number).values(**values))
            connection.execute(
                entries.insert(),
                [
                    {
                        "ticket_number": number,
                        "kind": "change",
                        "field": field,
                        "old_value": old,
                        "new_value": new,
                        "created_at": now,
                    }
                    for field, old, new in changed
                ],
            )
        return _detail(connection, number)
