"""The dashboard: how support is going, from the tickets of the past weeks."""

from collections.abc import Iterable
from datetime import UTC, date, datetime, timedelta, tzinfo
from statistics import fmean, median
from typing import Any

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import Connection, func, select

from support.api import Database
from support.sample_data.generate import TARGET_HOURS
from support.schema import PRIORITIES, Priority, ratings, tickets

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])

# This week and the 13 before it, which covers three months whatever day it is.
WEEKS = 14


class Week(BaseModel):
    # The Monday it starts on.
    start: date
    raised: int
    solved: int
    # Of the tickets raised this week, how many are past a target. One ticket can miss
    # both, and counts once in `breached`.
    breached: int
    late_first_replies: int
    late_solutions: int
    # The ratings customers left this week, and their average score.
    ratings: int
    satisfaction: float | None


class TimeToTarget(BaseModel):
    # How many tickets the median is of.
    tickets: int
    median_hours: float | None
    target_hours: float


class PriorityTimes(BaseModel):
    priority: Priority
    first_reply: TimeToTarget
    solve: TimeToTarget


class Dashboard(BaseModel):
    raised: int
    breached: int
    late_first_replies: int
    late_solutions: int
    ratings: int
    satisfaction: float | None
    # Every ticket that isn't solved now, however old.
    unsolved: int
    # Oldest first. The last one is this week so far.
    weeks: list[Week]
    # Most pressing first.
    priorities: list[PriorityTimes]


def _is_late(ticket: Any, stops: Iterable[datetime | None], target_hours: float, now: datetime) -> bool:
    """Whether a clock ran past its target. It runs until the first of its stops, or until now."""
    stopped_at = min((stop for stop in stops if stop is not None), default=now)
    due_at: datetime = ticket.created_at + timedelta(hours=target_hours)
    return stopped_at > due_at


def _time_to_target(raised: Iterable[Any], done_at: str, target_hours: float) -> TimeToTarget:
    hours = [
        (getattr(ticket, done_at) - ticket.created_at) / timedelta(hours=1)
        for ticket in raised
        if getattr(ticket, done_at) is not None
    ]
    return TimeToTarget(
        tickets=len(hours), median_hours=median(hours) if hours else None, target_hours=target_hours
    )


def summarize(connection: Connection, now: datetime, zone: tzinfo | None = None) -> Dashboard:
    """The dashboard at a time. Weeks start on Monday in the zone, or in this computer's."""

    def week_of(moment: datetime) -> date:
        day = moment.astimezone(zone).date()
        return day - timedelta(days=day.weekday())

    this_week = week_of(now)
    starts = [this_week - timedelta(weeks=back) for back in reversed(range(WEEKS))]
    every_ticket = connection.execute(select(tickets)).all()
    raised = [ticket for ticket in every_ticket if week_of(ticket.created_at) >= starts[0]]
    rated = [
        rating
        for rating in connection.execute(select(ratings))
        if week_of(rating.created_at) >= starts[0]
    ]

    late_first_replies = {
        ticket.number
        for ticket in raised
        # Solving a ticket without a reply stops this clock too.
        if _is_late(
            ticket, (ticket.first_answered_at, ticket.solved_at), TARGET_HOURS[ticket.priority][0], now
        )
    }
    late_solutions = {
        ticket.number
        for ticket in raised
        if _is_late(ticket, (ticket.solved_at,), TARGET_HOURS[ticket.priority][1], now)
    }
    breached = late_first_replies | late_solutions

    weeks = []
    for start in starts:
        numbers = {ticket.number for ticket in raised if week_of(ticket.created_at) == start}
        scores = [rating.score for rating in rated if week_of(rating.created_at) == start]
        weeks.append(
            Week(
                start=start,
                raised=len(numbers),
                solved=sum(
                    ticket.solved_at is not None and week_of(ticket.solved_at) == start
                    for ticket in every_ticket
                ),
                breached=len(numbers & breached),
                late_first_replies=len(numbers & late_first_replies),
                late_solutions=len(numbers & late_solutions),
                ratings=len(scores),
                satisfaction=fmean(scores) if scores else None,
            )
        )

    priorities = []
    for priority in reversed(PRIORITIES):
        reply_target, solve_target = TARGET_HOURS[priority]
        matching = [ticket for ticket in raised if ticket.priority == priority]
        priorities.append(
            PriorityTimes(
                priority=priority,
                first_reply=_time_to_target(matching, "first_answered_at", reply_target),
                solve=_time_to_target(matching, "solved_at", solve_target),
            )
        )

    return Dashboard(
        raised=len(raised),
        breached=len(breached),
        late_first_replies=len(late_first_replies),
        late_solutions=len(late_solutions),
        ratings=len(rated),
        satisfaction=fmean(rating.score for rating in rated) if rated else None,
        unsolved=connection.execute(
            select(func.count()).select_from(tickets).where(tickets.c.status != "Solved")
        ).scalar_one(),
        weeks=weeks,
        priorities=priorities,
    )


@router.get("")
def show_dashboard(engine: Database) -> Dashboard:
    with engine.begin() as connection:
        return summarize(connection, datetime.now(UTC))
