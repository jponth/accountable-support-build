"""The SLA targets: how long a ticket's first reply and its solution should take.

The clocks run in calendar hours from when the ticket was created, and don't pause. The
target is always the one for the ticket's current priority.
"""

from datetime import datetime, timedelta
from typing import Any, NamedTuple

from pydantic import BaseModel
from sqlalchemy import ColumnElement, Float, case, func, literal, or_

from support.schema import Priority, UtcDateTime, tickets


class TargetHours(NamedTuple):
    first_reply: float
    solve: float


TARGET_HOURS: dict[Priority, TargetHours] = {
    "Urgent": TargetHours(1, 4),
    "High": TargetHours(4, 24),
    "Normal": TargetHours(8, 72),
    "Low": TargetHours(24, 168),
}

# A ticket is close to a target once this share of the time has gone.
CLOSE_SHARE = 0.8


class Target(BaseModel):
    """One of a ticket's two clocks. Whoever shows it works out the time left."""

    # From this time until it's due, the ticket is close to the target.
    close_at: datetime
    due_at: datetime
    # When the clock stopped, or null while it's still running.
    stopped_at: datetime | None


class Sla(BaseModel):
    first_reply: Target
    solve: Target


def to_sla(
    priority: Priority,
    created_at: datetime,
    first_answered_at: datetime | None,
    solved_at: datetime | None,
) -> Sla:
    def target(hours: float, stopped_at: datetime | None) -> Target:
        return Target(
            close_at=created_at + timedelta(hours=hours * CLOSE_SHARE),
            due_at=created_at + timedelta(hours=hours),
            stopped_at=stopped_at,
        )

    hours = TARGET_HOURS[priority]
    # Solving a ticket also ends the wait for a first reply, if there wasn't one.
    replied_at = min((at for at in (first_answered_at, solved_at) if at), default=None)
    return Sla(
        first_reply=target(hours.first_reply, replied_at), solve=target(hours.solve, solved_at)
    )


# The same clocks in SQL, for filtering and sorting.


def _seconds(time: ColumnElement[Any]) -> ColumnElement[float]:
    return func.unixepoch(time, "subsec", type_=Float)


_replied_at = case(
    (tickets.c.solved_at < tickets.c.first_answered_at, tickets.c.solved_at),
    else_=func.coalesce(tickets.c.first_answered_at, tickets.c.solved_at),
)
_first_reply_due = _seconds(tickets.c.created_at) + case(
    {priority: hours.first_reply * 3600 for priority, hours in TARGET_HOURS.items()},
    value=tickets.c.priority,
)
_solve_due = _seconds(tickets.c.created_at) + case(
    {priority: hours.solve * 3600 for priority, hours in TARGET_HOURS.items()},
    value=tickets.c.priority,
)

# When each running clock is due, in the order of the time left. Null once it has stopped.
first_reply_running_due = case((_replied_at.is_(None), _first_reply_due))
solve_running_due = case((tickets.c.solved_at.is_(None), _solve_due))


def is_breached(now: datetime) -> ColumnElement[bool]:
    """Whether a ticket is past either target, or was when that clock stopped."""
    at = literal(now, UtcDateTime())
    return or_(
        _seconds(func.coalesce(_replied_at, at)) > _first_reply_due,
        _seconds(func.coalesce(tickets.c.solved_at, at)) > _solve_due,
    )
