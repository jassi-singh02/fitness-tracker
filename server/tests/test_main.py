from main import app
from db import get_session

FRONTEND = "http://localhost:5173"


def broken_session():
    raise RuntimeError("database is down")


# Without the CORS header the browser hides the response, and the frontend can only say "Failed to fetch"
def test_unexpected_errors_still_reach_the_frontend(client):
    app.dependency_overrides[get_session] = broken_session
    response = client.get("/exercises", headers={"Origin": FRONTEND})
    assert response.status_code == 500
    assert response.json() == {"detail": "Internal Server Error"}
    assert response.headers["access-control-allow-origin"] == FRONTEND


def test_other_sites_are_not_allowed(client):
    response = client.get("/exercises", headers={"Origin": "http://example.com"})
    assert "access-control-allow-origin" not in response.headers
