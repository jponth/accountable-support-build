"""The backend's JSON API."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI

from support import articles, customers, dashboard, satisfaction, team, ticket_detail, tickets
from support.database import database_path, open_database


def create_app(path: Path | None = None) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        app.state.engine = open_database(path or database_path())
        yield
        app.state.engine.dispose()

    app = FastAPI(title="Accountable Support", lifespan=lifespan)

    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    app.include_router(tickets.router)
    app.include_router(ticket_detail.router)
    app.include_router(customers.router)
    app.include_router(team.router)
    app.include_router(articles.router)
    app.include_router(dashboard.router)
    app.include_router(satisfaction.router)
    return app
