"""The database tables, and the values a ticket's status and priority can take."""

from datetime import UTC, datetime
from typing import Literal, get_args

from sqlalchemy import (
    CheckConstraint,
    Column,
    DateTime,
    Dialect,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    Text,
)
from sqlalchemy.types import TypeDecorator

Status = Literal["New", "Open", "Waiting on customer", "Solved"]
Priority = Literal["Low", "Normal", "High", "Urgent"]
EntryKind = Literal["customer", "reply", "note", "change"]
ChangedField = Literal["status", "priority", "assignee"]

# In the order they sort: a ticket's path through the team, and least to most pressing.
STATUSES: tuple[Status, ...] = get_args(Status)
PRIORITIES: tuple[Priority, ...] = get_args(Priority)


class UtcDateTime(TypeDecorator[datetime]):
    """Stores times in UTC and always gives them back with their time zone.

    SQLite has no time zones, so without this a time would come back without one, and
    a browser would read it as local time.
    """

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect: Dialect) -> datetime | None:
        if value is None:
            return None
        if value.tzinfo is None:
            raise ValueError("Times need a time zone")
        return value.astimezone(UTC).replace(tzinfo=None)

    def process_result_value(self, value: datetime | None, dialect: Dialect) -> datetime | None:
        return None if value is None else value.replace(tzinfo=UTC)


def _one_of(column: str, values: tuple[str, ...]) -> CheckConstraint:
    allowed = ", ".join(f"'{value}'" for value in values)
    return CheckConstraint(f"{column} IN ({allowed})")


metadata = MetaData()

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False, unique=True),
    Column("industry", String, nullable=False),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("organization_id", ForeignKey("organizations.id"), nullable=False, index=True),
    Column("name", String, nullable=False),
    Column("job_title", String, nullable=False),
    Column("email", String, nullable=False, unique=True),
)

team_members = Table(
    "team_members",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False, unique=True),
)

tickets = Table(
    "tickets",
    metadata,
    Column("number", Integer, primary_key=True),
    Column("subject", String, nullable=False),
    Column("contact_id", ForeignKey("contacts.id"), nullable=False, index=True),
    Column("priority", String, nullable=False),
    Column("status", String, nullable=False),
    Column("assignee_id", ForeignKey("team_members.id"), index=True),
    Column("created_at", UtcDateTime, nullable=False),
    Column("first_answered_at", UtcDateTime),
    Column("solved_at", UtcDateTime),
    _one_of("priority", PRIORITIES),
    _one_of("status", STATUSES),
)

# A ticket's conversation. An entry of kind "change" records a new status, priority or
# assignee in field, old_value and new_value, as shown to the team (an assignee's name,
# or null for nobody). Every other kind has a body.
entries = Table(
    "entries",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("ticket_number", ForeignKey("tickets.number"), nullable=False, index=True),
    Column("kind", String, nullable=False),
    # Who wrote a reply or a note. The customer's messages are from the ticket's contact.
    Column("author_id", ForeignKey("team_members.id")),
    Column("body", Text),
    Column("field", String),
    Column("old_value", String),
    Column("new_value", String),
    Column("created_at", UtcDateTime, nullable=False),
    _one_of("kind", get_args(EntryKind)),
    _one_of("field", get_args(ChangedField)),
    CheckConstraint("(kind = 'change') = (field IS NOT NULL)"),
    CheckConstraint("(kind = 'change') = (body IS NULL)"),
)

articles = Table(
    "articles",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("title", String, nullable=False),
    Column("category", String, nullable=False),
    Column("body", Text, nullable=False),
    Column("created_at", UtcDateTime, nullable=False),
    Column("updated_at", UtcDateTime, nullable=False),
)

ticket_articles = Table(
    "ticket_articles",
    metadata,
    Column("ticket_number", ForeignKey("tickets.number"), primary_key=True),
    Column("article_id", ForeignKey("articles.id"), primary_key=True, index=True),
    Column("linked_at", UtcDateTime, nullable=False),
)

ratings = Table(
    "ratings",
    metadata,
    Column("ticket_number", ForeignKey("tickets.number"), primary_key=True),
    Column("score", Integer, nullable=False),
    Column("comment", Text),
    Column("created_at", UtcDateTime, nullable=False),
    CheckConstraint("score BETWEEN 1 AND 5"),
)
