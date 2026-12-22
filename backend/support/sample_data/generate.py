"""Builds the sample data around the current time, so a fresh copy always looks current.

The same tickets come out every time. Only their dates move.
"""

import random
import unicodedata
from collections import Counter
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any

from sqlalchemy import Connection

from support.sample_data.articles import ARTICLES
from support.sample_data.people import CUSTOMERS, TEAM
from support.sample_data.scenarios import COMMENTS, SCENARIOS, Scenario
from support.schema import (
    Priority,
    Status,
    articles,
    contacts,
    entries,
    organizations,
    ratings,
    team_members,
    ticket_articles,
    tickets,
)

FIRST_NUMBER = 1001
HISTORY_DAYS = 90

# Hours to the first reply and to solving the ticket, from docs/intent.md.
TARGET_HOURS: dict[Priority, tuple[float, float]] = {
    "Urgent": (1, 4),
    "High": (4, 24),
    "Normal": (8, 72),
    "Low": (24, 168),
}

# The tickets still being worked on: status, priority and age in hours. Some are close to
# a target and some are past one. Every other ticket is solved.
UNSOLVED: tuple[tuple[Status, Priority, float], ...] = (
    ("New", "Normal", 0.2),
    ("New", "Urgent", 0.8),
    ("New", "Low", 2),
    ("New", "High", 3.6),
    ("New", "Normal", 4.5),
    ("New", "Normal", 7.4),
    ("New", "High", 6),
    ("New", "Low", 22),
    ("New", "Normal", 11),
    ("Open", "Urgent", 1.5),
    ("Open", "Urgent", 3.6),
    ("Open", "High", 8),
    ("Open", "High", 22.5),
    ("Open", "Normal", 20),
    ("Open", "Normal", 45),
    ("Open", "Normal", 68),
    ("Open", "Low", 60),
    ("Open", "High", 40),
    ("Open", "Normal", 130),
    ("Open", "Low", 260),
    ("Waiting on customer", "Urgent", 3),
    ("Waiting on customer", "High", 12),
    ("Waiting on customer", "Normal", 28),
    ("Waiting on customer", "Normal", 52),
    ("Waiting on customer", "Low", 90),
    ("Waiting on customer", "Low", 158),
    ("Waiting on customer", "High", 75),
    ("Waiting on customer", "Normal", 190),
    ("Waiting on customer", "Low", 400),
)


class Conversation:
    """A ticket and its entries, built one step at a time so that they always agree."""

    def __init__(
        self, number: int, contact_id: int, subject: str, priority: Priority, message: str, at: datetime
    ) -> None:
        self.ticket: dict[str, Any] = {
            "number": number,
            "subject": subject,
            "contact_id": contact_id,
            "priority": priority,
            "status": "New",
            "assignee_id": None,
            "created_at": at,
            "first_answered_at": None,
            "solved_at": None,
        }
        self.entries: list[dict[str, Any]] = []
        self._add("customer", at, body=message)

    def _add(self, kind: str, at: datetime, **values: Any) -> None:
        blank = dict.fromkeys(("author_id", "body", "field", "old_value", "new_value"))
        self.entries.append(
            {"ticket_number": self.ticket["number"], "kind": kind, "created_at": at, **blank, **values}
        )

    def _change(self, field: str, old: str | None, new: str | None, at: datetime) -> None:
        self._add("change", at, field=field, old_value=old, new_value=new)

    def assign(self, member_id: int, at: datetime) -> None:
        old = self.ticket["assignee_id"]
        self._change("assignee", TEAM[old - 1] if old else None, TEAM[member_id - 1], at)
        self.ticket["assignee_id"] = member_id

    def set_priority(self, priority: Priority, at: datetime) -> None:
        self._change("priority", self.ticket["priority"], priority, at)
        self.ticket["priority"] = priority

    def set_status(self, status: Status, at: datetime) -> None:
        if self.ticket["status"] == status:
            return
        self._change("status", self.ticket["status"], status, at)
        self.ticket["status"] = status
        self.ticket["solved_at"] = at if status == "Solved" else None

    def reply(self, body: str, at: datetime) -> None:
        self._add("reply", at, body=body, author_id=self.ticket["assignee_id"])
        self.ticket["first_answered_at"] = self.ticket["first_answered_at"] or at

    def note(self, body: str, at: datetime) -> None:
        self._add("note", at, body=body, author_id=self.ticket["assignee_id"])

    def answer(self, body: str, at: datetime) -> None:
        self._add("customer", at, body=body)


def _email(name: str, organization: str) -> str:
    def plain(text: str) -> str:
        ascii_text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
        return ascii_text.lower().replace("&", "and")

    return f"{plain(name).replace(' ', '.')}@{plain(organization).replace(' ', '')}.example"


def _insert_people(connection: Connection) -> None:
    connection.execute(
        team_members.insert(), [{"id": id_, "name": name} for id_, name in enumerate(TEAM, 1)]
    )
    organization_rows = []
    contact_rows: list[dict[str, Any]] = []
    for organization_id, (organization, industry, people) in enumerate(CUSTOMERS, 1):
        organization_rows.append({"id": organization_id, "name": organization, "industry": industry})
        for name, job_title in people:
            contact_rows.append(
                {
                    "id": len(contact_rows) + 1,
                    "organization_id": organization_id,
                    "name": name,
                    "job_title": job_title,
                    "email": _email(name, organization),
                }
            )
    connection.execute(organizations.insert(), organization_rows)
    connection.execute(contacts.insert(), contact_rows)


@dataclass(frozen=True)
class Planned:
    scenario: Scenario
    subject: str
    message: str
    status: Status
    priority: Priority
    created_at: datetime


def _plan_tickets(now: datetime, rng: random.Random) -> list[Planned]:
    """Matches every sample subject with a status, a priority and an age. Oldest first."""
    topics = [(scenario, *ticket) for scenario in SCENARIOS for ticket in scenario.tickets]
    rng.shuffle(topics)
    planned = []
    for status, priority, hours in UNSOLVED:
        topic = next(topic for topic in topics if priority in topic[0].priorities)
        topics.remove(topic)
        planned.append(Planned(*topic, status, priority, now - timedelta(hours=hours)))

    for index, topic in enumerate(topics):
        # Spread evenly over the three months, during the working day.
        days_ago = 3 + (HISTORY_DAYS - 3) * (index + rng.random()) / len(topics)
        created_at = (now - timedelta(days=days_ago)).replace(
            hour=rng.randint(7, 17), minute=rng.randint(0, 59)
        )
        priority = rng.choice(topic[0].priorities)
        planned.append(Planned(*topic, "Solved", priority, created_at))
    return sorted(planned, key=lambda ticket: ticket.created_at)


def _choose_contact(scenario: Scenario, used: Counter[str], rng: random.Random) -> tuple[int, str]:
    """The id and name of a contact whose organization suits the scenario."""
    suited = [
        organization
        for organization, industry, _ in CUSTOMERS
        if not scenario.industries or industry in scenario.industries
    ]
    # Shares the tickets out. The random part gives some organizations more than others.
    chosen = min(suited, key=lambda organization: used[organization] + rng.random() * 4)
    used[chosen] += 1
    people = [
        (contact_id, name)
        for contact_id, (organization, name) in enumerate(
            ((organization, name) for organization, _, people in CUSTOMERS for name, _ in people), 1
        )
        if organization == chosen
    ]
    # The main contact, who comes first, raises most of them.
    return people[0] if rng.random() < 0.65 else rng.choice(people[1:])


def _write_conversation(
    talk: Conversation, scenario: Scenario, status: Status, greeting: str, now: datetime, rng: random.Random
) -> None:
    """Takes a new ticket through its conversation until it reaches the status."""
    created: datetime = talk.ticket["created_at"]
    priority: Priority = talk.ticket["priority"]
    reply_target, solve_target = TARGET_HOURS[priority]
    age = (now - created) / timedelta(hours=1)
    member_id = rng.choices(range(1, len(TEAM) + 1), weights=(5, 4, 6, 3))[0]

    def at(hours: float) -> datetime:
        return created + timedelta(hours=hours)

    if status == "New":
        if rng.random() < 0.4:
            talk.assign(member_id, at(age * 0.5))
        return

    # Roughly one first reply in eight, and one solution in six, misses its target.
    answered = reply_target * (rng.uniform(1.1, 2.2) if rng.random() < 0.12 else rng.uniform(0.1, 0.85))
    solved = solve_target * (rng.uniform(1.05, 1.9) if rng.random() < 0.17 else rng.uniform(0.2, 0.9))
    if status == "Solved":
        solved = min(solved, age * 0.95)
        answered = min(answered, solved * 0.4)
        end = solved
    else:
        answered = min(answered, age * 0.4)
        end = min(age * 0.9, solve_target)
    gap = end - answered

    talk.assign(member_id, at(answered * 0.4))
    if priority != "Low" and rng.random() < 0.12:
        # The ticket came in one step lower, and the team raised it.
        lower: dict[Priority, Priority] = {"Normal": "Low", "High": "Normal", "Urgent": "High"}
        talk.ticket["priority"] = lower[priority]
        talk.set_priority(priority, at(answered * 0.6))
    talk.set_status("Open", at(answered * 0.7))

    sign_off = TEAM[member_id - 1].split()[0]
    if status == "Solved" and rng.random() < 0.25:
        # Some problems are solved without asking anything.
        talk.reply(f"Hi {greeting},\n\n{scenario.fix}\n\n{sign_off}", at(answered))
        talk.set_status("Solved", at(solved))
        return

    talk.reply(f"Hi {greeting},\n\n{scenario.question}\n\n{sign_off}", at(answered))
    talk.set_status("Waiting on customer", at(answered + gap * 0.01))
    if status == "Waiting on customer":
        if rng.random() < 0.5:
            talk.note(scenario.note, at(answered + gap * 0.1))
        return

    talk.answer(scenario.answer, at(answered + gap * rng.uniform(0.15, 0.4)))
    talk.set_status("Open", at(answered + gap * 0.45))
    if rng.random() < 0.15:
        member_id = member_id % len(TEAM) + 1
        talk.assign(member_id, at(answered + gap * 0.5))
        sign_off = TEAM[member_id - 1].split()[0]
    if rng.random() < 0.6:
        talk.note(scenario.note, at(answered + gap * rng.uniform(0.55, 0.8)))
    if status == "Solved":
        talk.reply(f"Hi {greeting},\n\n{scenario.fix}\n\n{sign_off}", at(solved - gap * 0.02))
        talk.set_status("Solved", at(solved))


def _rating(ticket: dict[str, Any], now: datetime, rng: random.Random) -> dict[str, Any] | None:
    """What the customer thought, which depends on how long they waited."""
    rated_at = ticket["solved_at"] + timedelta(hours=rng.uniform(0.5, 30))
    if rng.random() > 0.88 or rated_at > now:
        return None
    reply_target, solve_target = TARGET_HOURS[ticket["priority"]]
    late = (
        ticket["first_answered_at"] - ticket["created_at"] > timedelta(hours=reply_target)
        or ticket["solved_at"] - ticket["created_at"] > timedelta(hours=solve_target)
    )
    # Customers have become a little happier over the three months.
    recent = 1 - (now - ticket["created_at"]) / timedelta(days=HISTORY_DAYS)
    weights = (12, 24, 34, 22, 8) if late else (1, 2, 12 - 6 * recent, 40, 34 + 26 * recent)
    score = rng.choices((1, 2, 3, 4, 5), weights=weights)[0]
    comment = rng.choice(COMMENTS[score]) if rng.random() < 0.55 else None
    return {
        "ticket_number": ticket["number"],
        "score": score,
        "comment": comment,
        "created_at": rated_at,
    }


def insert(connection: Connection, now: datetime) -> None:
    """Fills empty tables with the sample data."""
    rng = random.Random(2024)
    _insert_people(connection)

    article_ids = {key: id_ for id_, key in enumerate(ARTICLES, 1)}
    article_rows = []
    for key, (title, category, body) in ARTICLES.items():
        written_at = now - timedelta(days=rng.uniform(100, 300))
        article_rows.append(
            {
                "id": article_ids[key],
                "title": title,
                "category": category,
                "body": body,
                "created_at": written_at,
                "updated_at": written_at + timedelta(days=rng.uniform(0, 95)),
            }
        )
    connection.execute(articles.insert(), article_rows)

    used: Counter[str] = Counter()
    ticket_rows, entry_rows, link_rows, rating_rows = [], [], [], []
    for number, planned in enumerate(_plan_tickets(now, rng), FIRST_NUMBER):
        scenario, status = planned.scenario, planned.status
        contact_id, contact_name = _choose_contact(scenario, used, rng)
        talk = Conversation(
            number, contact_id, planned.subject, planned.priority, planned.message, planned.created_at
        )
        _write_conversation(talk, scenario, status, contact_name.split()[0], now, rng)
        ticket_rows.append(talk.ticket)
        entry_rows.extend(talk.entries)

        answered_at = talk.ticket["first_answered_at"]
        if scenario.article and answered_at and rng.random() < 0.6:
            link_rows.append(
                {
                    "ticket_number": number,
                    "article_id": article_ids[scenario.article],
                    "linked_at": answered_at,
                }
            )
        if status == "Solved" and (rating := _rating(talk.ticket, now, rng)):
            rating_rows.append(rating)

    connection.execute(tickets.insert(), ticket_rows)
    connection.execute(entries.insert(), entry_rows)
    connection.execute(ticket_articles.insert(), link_rows)
    connection.execute(ratings.insert(), rating_rows)
