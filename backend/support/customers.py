"""The customer organizations and their contacts."""

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import select

from support.api import Database
from support.schema import contacts, organizations

router = APIRouter(prefix="/api/organizations", tags=["customers"])


class Contact(BaseModel):
    id: int
    name: str
    job_title: str
    email: str


class Organization(BaseModel):
    id: int
    name: str
    industry: str
    contacts: list[Contact]


@router.get("")
def list_organizations(engine: Database) -> list[Organization]:
    with engine.begin() as connection:
        found = {
            row["id"]: Organization(**row, contacts=[])
            for row in connection.execute(
                select(organizations).order_by(organizations.c.name)
            ).mappings()
        }
        for row in connection.execute(select(contacts).order_by(contacts.c.name)).mappings():
            found[row["organization_id"]].contacts.append(Contact.model_validate(dict(row)))
    return list(found.values())
