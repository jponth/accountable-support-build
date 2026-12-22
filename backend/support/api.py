"""What the API's routes share."""

from typing import Annotated, cast

from fastapi import Depends, Request
from sqlalchemy import Engine


def _engine(request: Request) -> Engine:
    return cast(Engine, request.app.state.engine)


# Routes open their own transaction with `engine.begin()`, so a change is saved before
# the response goes out.
Database = Annotated[Engine, Depends(_engine)]
