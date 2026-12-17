import itertools
import os

os.environ.setdefault("BCRYPT_ROUNDS", "4")  # fast hashing in tests (must precede app imports)

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.base import Base
from app.db.session import get_db
from app.main import create_app

API = "/api/v1"
_counter = itertools.count(1)


@pytest.fixture()
def client():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)

    @event.listens_for(engine, "connect")
    def _fk(dbapi_conn, _):
        dbapi_conn.execute("PRAGMA foreign_keys=ON")

    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine, autoflush=False)

    def override_get_db():
        db = Session()
        try:
            yield db
        finally:
            db.close()

    app = create_app()
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c


class Actor:
    """A registered + logged-in user with a ready-to-use auth header."""

    def __init__(self, client, name):
        n = next(_counter)
        self.email = f"{name}{n}@example.com"
        r = client.post(f"{API}/auth/register", json={"email": self.email, "full_name": name.title(), "password": "Passw0rd!"})
        assert r.status_code == 201, r.text
        self.id = r.json()["data"]["id"]
        r = client.post(f"{API}/auth/login", json={"email": self.email, "password": "Passw0rd!"})
        self.token = r.json()["data"]["access_token"]
        self.h = {"Authorization": f"Bearer {self.token}"}


@pytest.fixture()
def make_user(client):
    return lambda name: Actor(client, name)


@pytest.fixture()
def world(client, make_user):
    """owner + two members (alice, bob) + an outsider, with one project owner/alice/bob belong to."""
    owner, alice, bob, outsider = (make_user(n) for n in ("owner", "alice", "bob", "outsider"))
    r = client.post(f"{API}/projects", json={"name": "Apollo", "description": "Moon"}, headers=owner.h)
    pid = r.json()["data"]["id"]
    for u in (alice, bob):
        assert client.post(f"{API}/projects/{pid}/members", json={"user_id": u.id}, headers=owner.h).status_code == 201

    class W: ...
    w = W()
    w.owner, w.alice, w.bob, w.outsider, w.pid = owner, alice, bob, outsider, pid
    return w


def new_task(client, actor, pid, **kw):
    body = {"title": "Task", **kw}
    r = client.post(f"{API}/projects/{pid}/tasks", json=body, headers=actor.h)
    assert r.status_code == 201, r.text
    return r.json()["data"]
