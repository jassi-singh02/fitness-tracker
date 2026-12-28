# Shared pytest fixtures: available to every test file in this folder, no import needed.
import os
import bcrypt
import pytest

# Test-only settings. They have to be set before main is imported, and they win over .env.
PASSWORD = "test password"
os.environ["DATABASE_URL"] = "postgresql://nobody@localhost/unused"
os.environ["APP_PASSWORD_HASH"] = bcrypt.hashpw(PASSWORD.encode(), bcrypt.gensalt(rounds=4)).decode()
os.environ["JWT_SECRET"] = "a-secret-that-is-only-for-the-tests"

from fastapi.testclient import TestClient
from sqlalchemy import event
from sqlmodel import SQLModel, Session, create_engine
from sqlmodel.pool import StaticPool

from main import app
from auth import get_current_user
from db import get_session


@pytest.fixture
def session():
    # A throwaway in-memory database, fresh for each test
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    # SQLite ignores foreign keys unless asked. Postgres always enforces them.
    event.listen(engine, "connect", lambda connection, _: connection.execute("PRAGMA foreign_keys=ON"))
    SQLModel.metadata.create_all(engine)
    with Session(engine) as session:
        yield session


# Not logged in
@pytest.fixture
def anonymous(session):
    # Swap the real database session for the test one
    app.dependency_overrides[get_session] = lambda: session
    yield TestClient(app)
    app.dependency_overrides.clear()


# Already logged in, so the other tests don't have to think about it
@pytest.fixture
def client(anonymous):
    app.dependency_overrides[get_current_user] = lambda: "me"
    return anonymous
