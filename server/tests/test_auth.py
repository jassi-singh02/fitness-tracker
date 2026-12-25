from datetime import datetime, timedelta, timezone
import jwt
import pytest
from fastapi.routing import APIRoute
from pydantic import ValidationError

from config import Settings, settings
from routers import exercises, sets, workouts
from tests.conftest import PASSWORD

DATA_ROUTES = [
    (method, route.path)
    for router in (exercises.router, workouts.router, sets.router)
    for route in router.routes if isinstance(route, APIRoute)
    for method in route.methods
]


def make_token(secret=settings.jwt_secret, **changes):
    payload = {"sub": "me", "exp": datetime.now(timezone.utc) + timedelta(days=1)} | changes
    return jwt.encode({k: v for k, v in payload.items() if v is not None}, secret, algorithm="HS256")


def get_workouts(client, token):
    return client.get("/workouts", headers={"Authorization": f"Bearer {token}"})


def test_there_are_data_routes_to_check():
    assert len(DATA_ROUTES) >= 15


@pytest.mark.parametrize("method, path", DATA_ROUTES)
def test_every_data_route_needs_a_login(anonymous, method, path):
    url = path.replace("{exercise_id}", "1").replace("{workout_id}", "1").replace("{set_id}", "1")
    response = anonymous.request(method, url)
    assert response.status_code == 401
    assert response.json() == {"detail": "Please log in"}


def test_logging_in_gives_a_token_that_works(anonymous):
    response = anonymous.post("/login", json={"password": PASSWORD})
    assert response.status_code == 200
    assert get_workouts(anonymous, response.json()["token"]).status_code == 200


def test_a_login_lasts_30_days(anonymous):
    token = anonymous.post("/login", json={"password": PASSWORD}).json()["token"]
    expires = jwt.decode(token, settings.jwt_secret, algorithms=["HS256"])["exp"]
    days = (expires - datetime.now(timezone.utc).timestamp()) / 86400
    assert 29.9 < days <= 30


@pytest.mark.parametrize("password", ["", "wrong", PASSWORD.upper(), "x" * 100])
def test_wrong_passwords_are_refused(anonymous, password):
    response = anonymous.post("/login", json={"password": password})
    assert response.status_code == 401
    assert response.json() == {"detail": "Wrong password"}


@pytest.mark.parametrize("token", [
    "nonsense",
    make_token(exp=datetime.now(timezone.utc) - timedelta(seconds=1)),
    make_token(exp=None),
    make_token(secret="somebody-elses-secret-that-is-long-enough"),
    jwt.encode({"sub": "me"}, None, algorithm="none"),
], ids=["nonsense", "expired", "never expires", "wrong secret", "unsigned"])
def test_bad_tokens_are_refused(anonymous, token):
    assert get_workouts(anonymous, token).status_code == 401


def test_health_works_without_a_login(anonymous):
    assert anonymous.get("/health").json() == {"status": "ok"}


@pytest.mark.parametrize("name", ["APP_PASSWORD_HASH", "JWT_SECRET"])
@pytest.mark.parametrize("value", [None, "", "short"])
def test_the_api_refuses_to_start_without_the_login_settings(monkeypatch, name, value):
    if value is None:
        monkeypatch.delenv(name)
    else:
        monkeypatch.setenv(name, value)
    with pytest.raises(ValidationError):
        Settings(_env_file=None)


@pytest.mark.parametrize("given", ["postgres://u:p@h/db", "postgresql://u:p@h/db", "postgresql+psycopg://u:p@h/db"])
def test_any_postgres_address_works(monkeypatch, given):
    monkeypatch.setenv("DATABASE_URL", given)
    assert Settings(_env_file=None).database_url == "postgresql+psycopg://u:p@h/db"
