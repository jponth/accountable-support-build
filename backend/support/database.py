"""Opens the SQLite database, creating it with the sample data the first time."""

import os
import unicodedata
from datetime import UTC, datetime
from pathlib import Path
from sqlite3 import Connection as SqliteConnection

from sqlalchemy import Connection, Engine, create_engine, event, select

from support import sample_data
from support.schema import metadata, organizations

DEFAULT_PATH = Path(__file__).resolve().parents[2] / "data" / "support.db"


def database_path() -> Path:
    """The database file: data/support.db, unless SUPPORT_DB names another."""
    return Path(os.environ.get("SUPPORT_DB") or DEFAULT_PATH)


def fold(text: str | None) -> str | None:
    """Text without its case or accents, so a search for "tomas" finds "Tomás"."""
    if text is None:
        return None
    decomposed = unicodedata.normalize("NFKD", text.casefold())
    return "".join(char for char in decomposed if not unicodedata.combining(char))


def connect(path: Path) -> Engine:
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(f"sqlite:///{path}")

    @event.listens_for(engine, "connect")
    def set_up_connection(connection: SqliteConnection, _record: object) -> None:
        # Python's driver only starts a transaction at the first insert or update, which
        # leaves out creating tables. Turn that off, and start every transaction below.
        connection.isolation_level = None
        connection.execute("PRAGMA foreign_keys = ON")
        connection.create_function("fold", 1, fold, deterministic=True)

    @event.listens_for(engine, "begin")
    def begin(connection: Connection) -> None:
        connection.exec_driver_sql("BEGIN")

    return engine


def open_database(path: Path) -> Engine:
    """Opens the database, and fills it with the sample data if it's new."""
    engine = connect(path)
    with engine.begin() as connection:
        metadata.create_all(connection)
        if connection.execute(select(organizations.c.id).limit(1)).first() is None:
            sample_data.insert(connection, now=datetime.now(UTC))
    return engine


def reset_database(path: Path) -> None:
    """Replaces everything in the database with fresh sample data, or changes nothing if it fails."""
    engine = connect(path)
    with engine.begin() as connection:
        metadata.drop_all(connection)
        metadata.create_all(connection)
        sample_data.insert(connection, now=datetime.now(UTC))
    engine.dispose()
