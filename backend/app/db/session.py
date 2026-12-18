import os
import ssl
from collections.abc import Iterator

from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings

_is_sqlite = settings.database_url.startswith("sqlite")


def _connect_args() -> dict:
    if _is_sqlite:
        return {"check_same_thread": False}
    # Managed MySQL (Aiven, TiDB Cloud, ...) requires TLS. Set DB_SSL=true to enable it;
    # optionally point DB_SSL_CA at a CA file (Aiven provides one), else system CAs are used.
    if os.getenv("DB_SSL", "").lower() in ("1", "true", "yes"):
        return {"ssl": ssl.create_default_context(cafile=os.getenv("DB_SSL_CA") or None)}
    return {}


engine = create_engine(
    settings.database_url,
    pool_pre_ping=True,
    pool_recycle=1800,
    connect_args=_connect_args(),
)

if _is_sqlite:  # enforce FKs so cascades behave like MySQL

    @event.listens_for(engine, "connect")
    def _enable_sqlite_fk(dbapi_conn, _):
        dbapi_conn.execute("PRAGMA foreign_keys=ON")


SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=True)


def get_db() -> Iterator[Session]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()