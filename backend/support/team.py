"""The support team."""

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import select

from support.api import Database
from support.schema import team_members

router = APIRouter(prefix="/api/team", tags=["team"])


class TeamMember(BaseModel):
    id: int
    name: str


@router.get("")
def list_team(engine: Database) -> list[TeamMember]:
    with engine.begin() as connection:
        rows = connection.execute(select(team_members).order_by(team_members.c.name)).mappings()
        return [TeamMember.model_validate(dict(row)) for row in rows]
