import pytest
from sqlalchemy.exc import IntegrityError
from sqlmodel import select
from models import Exercise
from routers.exercises import ExerciseSecondaryMuscle

BENCH = {
    "name": "Bench Press",
    "muscle_group": "Chest",
    "load_type": "external",
    "measured_by": "reps",
    "archived_at": None,
    "secondary_muscle_groups": ["Front Delts", "Triceps"],
}


def create(client, **overrides):
    # Creates an exercise (Bench Press unless overridden) and returns the response JSON
    response = client.post("/exercises", json={**BENCH, **overrides})
    assert response.status_code == 200, response.text
    return response.json()


# ---------- POST ----------

def test_create_returns_exercise_with_secondaries(client):
    data = create(client)
    assert data["id"] is not None
    assert data["name"] == "Bench Press"
    # The database doesn't guarantee order, so compare as sets
    assert set(data["secondary_muscle_groups"]) == {"Front Delts", "Triceps"}


def test_create_uses_defaults_for_missing_fields(client):
    response = client.post("/exercises", json={
        "name": "Lateral Raise",
        "muscle_group": "Side Delts",
        "load_type": "external",
    })
    assert response.status_code == 200
    data = response.json()
    assert data["measured_by"] == "reps"
    assert data["archived_at"] is None
    assert data["secondary_muscle_groups"] == []


# Step 1: checks your new 422 format from main.py
def test_create_with_invalid_muscle_group_returns_422(client):
    response = client.post("/exercises", json={**BENCH, "muscle_group": "Pecs"})
    assert response.status_code == 422
    body = response.json()
    assert body["detail"] == "Invalid input"
    assert body["errors"][0]["field"] == "muscle_group"


def test_create_missing_required_field_returns_422(client):
    response = client.post("/exercises", json={"name": "No Muscle", "load_type": "external"})
    assert response.status_code == 422
    fields = [e["field"] for e in response.json()["errors"]]
    assert "muscle_group" in fields


# Step 2: "assisted" is gone, so it should now be rejected
def test_assisted_load_type_is_rejected(client):
    response = client.post("/exercises", json={**BENCH, "load_type": "assisted"})
    assert response.status_code == 422


# Step 3: primary/secondary rules on POST (your model_validator)
def test_primary_cannot_also_be_secondary(client):
    response = client.post("/exercises", json={**BENCH, "secondary_muscle_groups": ["Chest"]})
    assert response.status_code == 422
    error = response.json()["errors"][0]
    assert error["field"] == "request"   # whole-model error, so no single field
    assert "primary" in error["message"]


def test_duplicate_secondaries_are_rejected(client):
    response = client.post("/exercises", json={**BENCH, "secondary_muscle_groups": ["Triceps", "Triceps"]})
    assert response.status_code == 422
    assert "duplicates" in response.json()["errors"][0]["message"]


def test_create_duplicate_name_returns_409(client):
    create(client)
    response = client.post("/exercises", json={**BENCH, "name": "bench PRESS"})
    assert response.status_code == 409
    assert len(client.get("/exercises").json()) == 1


def test_create_archived_name_says_to_unarchive(client):
    create(client, archived_at="2026-11-09")
    response = client.post("/exercises", json=BENCH)
    assert response.status_code == 409
    assert "archived" in response.json()["detail"]


# The route checks first, but the index is what guarantees it
def test_database_refuses_duplicate_names(client, session):
    create(client)
    session.add(Exercise(name="BENCH PRESS", muscle_group="Chest", load_type="external"))
    with pytest.raises(IntegrityError):
        session.commit()
    session.rollback()


def test_create_trims_the_name(client):
    assert create(client, name="  Bench Press ")["name"] == "Bench Press"


@pytest.mark.parametrize("name", ["", "   "])
def test_blank_names_are_rejected(client, name):
    assert client.post("/exercises", json={**BENCH, "name": name}).status_code == 422
    created = create(client)
    assert client.patch(f"/exercises/{created['id']}", json={"name": name}).status_code == 422


# ---------- GET ----------

def test_list_is_sorted_by_name(client):
    for name in ["Squat", "bench press", "Deadlift"]:
        create(client, name=name)
    assert [e["name"] for e in client.get("/exercises").json()] == ["bench press", "Deadlift", "Squat"]


def test_get_exercise_includes_secondaries(client):
    created = create(client)
    response = client.get(f"/exercises/{created['id']}")
    assert response.status_code == 200
    assert set(response.json()["secondary_muscle_groups"]) == {"Front Delts", "Triceps"}


def test_get_missing_exercise_returns_404(client):
    response = client.get("/exercises/999")
    assert response.status_code == 404


def test_list_filters_by_muscle_group(client):
    create(client)
    # Step 2: Pull-up sample now uses bodyweight
    create(client, name="Pull-up", muscle_group="Lats", load_type="bodyweight",
           secondary_muscle_groups=["Biceps"])
    response = client.get("/exercises", params={"muscle_group": "Lats"})
    names = [e["name"] for e in response.json()]
    assert names == ["Pull-up"]


def test_archived_exercises_hidden_unless_requested(client):
    create(client, name="Old Exercise", archived_at="2026-11-09")

    default = client.get("/exercises").json()
    assert default == []

    with_archived = client.get("/exercises", params={"include_archived": True}).json()
    assert [e["name"] for e in with_archived] == ["Old Exercise"]


# ---------- PATCH ----------

def test_patch_one_field_leaves_everything_else(client):
    created = create(client)
    response = client.patch(f"/exercises/{created['id']}", json={"name": "Flat Bench Press"})
    assert response.status_code == 200
    data = response.json()
    assert data["name"] == "Flat Bench Press"
    assert data["muscle_group"] == "Chest"
    assert set(data["secondary_muscle_groups"]) == {"Front Delts", "Triceps"}


def test_rename_to_a_taken_name_returns_409(client):
    create(client)
    other = create(client, name="Incline Bench Press")
    response = client.patch(f"/exercises/{other['id']}", json={"name": "BENCH press"})
    assert response.status_code == 409
    assert client.get(f"/exercises/{other['id']}").json()["name"] == "Incline Bench Press"


def test_rename_can_change_only_the_capitals(client):
    created = create(client)
    response = client.patch(f"/exercises/{created['id']}", json={"name": "BENCH PRESS"})
    assert response.status_code == 200
    assert response.json()["name"] == "BENCH PRESS"


def test_patch_secondaries_replaces_the_list(client):
    created = create(client)
    response = client.patch(f"/exercises/{created['id']}", json={"secondary_muscle_groups": ["Triceps"]})
    assert response.json()["secondary_muscle_groups"] == ["Triceps"]


# Step 3: PATCH-side checks (in the route, so 400 instead of 422)
def test_patch_primary_into_stored_secondary_returns_400(client):
    created = create(client)  # secondaries: Front Delts, Triceps
    response = client.patch(f"/exercises/{created['id']}", json={"muscle_group": "Triceps"})
    assert response.status_code == 400
    # And nothing should have changed
    assert client.get(f"/exercises/{created['id']}").json()["muscle_group"] == "Chest"


def test_patch_secondaries_to_include_primary_returns_400(client):
    created = create(client)
    response = client.patch(f"/exercises/{created['id']}", json={"secondary_muscle_groups": ["Chest"]})
    assert response.status_code == 400


def test_patch_duplicate_secondaries_returns_400(client):
    created = create(client)
    response = client.patch(f"/exercises/{created['id']}", json={"secondary_muscle_groups": ["Biceps", "Biceps"]})
    assert response.status_code == 400


# These columns can't be empty, so null has to be refused before it reaches the database
@pytest.mark.parametrize("field", ["name", "muscle_group", "measured_by"])
def test_patch_null_for_required_field_returns_422(client, field):
    created = create(client)
    response = client.patch(f"/exercises/{created['id']}", json={field: None})
    assert response.status_code == 422
    assert response.json()["errors"][0]["field"] == field
    assert client.get(f"/exercises/{created['id']}").json() == created


def test_patch_null_archived_at_unarchives(client):
    created = create(client, archived_at="2026-11-09")
    response = client.patch(f"/exercises/{created['id']}", json={"archived_at": None})
    assert response.status_code == 200
    assert response.json()["archived_at"] is None


# Changing load_type would change what every past weight means, so PATCH doesn't have it
def test_patch_cannot_change_load_type(client):
    created = create(client)
    client.patch(f"/exercises/{created['id']}", json={"load_type": "bodyweight"})
    assert client.get(f"/exercises/{created['id']}").json()["load_type"] == "external"


def log_bench_set(client, exercise_id):
    workout = client.post("/workouts", json={}).json()
    response = client.post(f"/workouts/{workout['id']}/sets",
                           json=[{"exercise_id": exercise_id, "weight": 165, "reps": 6}])
    assert response.status_code == 200, response.text


def test_patch_measured_by_allowed_with_no_sets(client):
    created = create(client)
    response = client.patch(f"/exercises/{created['id']}", json={"measured_by": "time"})
    assert response.status_code == 200
    assert response.json()["measured_by"] == "time"


def test_patch_measured_by_blocked_once_sets_exist(client):
    created = create(client)
    log_bench_set(client, created["id"])
    response = client.patch(f"/exercises/{created['id']}", json={"measured_by": "time"})
    assert response.status_code == 409
    assert client.get(f"/exercises/{created['id']}").json()["measured_by"] == "reps"


def test_patch_same_measured_by_is_fine_with_sets(client):
    # A form may send every field back, so sending the value it already has isn't a change
    created = create(client)
    log_bench_set(client, created["id"])
    response = client.patch(f"/exercises/{created['id']}", json={"measured_by": "reps", "name": "Flat Bench"})
    assert response.status_code == 200
    assert response.json()["name"] == "Flat Bench"


def test_patch_missing_exercise_returns_404(client):
    response = client.patch("/exercises/999", json={"name": "Nope"})
    assert response.status_code == 404


# ---------- DELETE ----------

def test_delete_removes_exercise_and_its_secondaries(client, session):
    created = create(client)

    response = client.delete(f"/exercises/{created['id']}")
    assert response.status_code == 200
    assert response.json()["name"] == "Bench Press"

    assert client.get(f"/exercises/{created['id']}").status_code == 404
    # The link rows should be gone too
    assert session.exec(select(ExerciseSecondaryMuscle)).all() == []


def test_delete_missing_exercise_returns_404(client):
    response = client.delete("/exercises/999")
    assert response.status_code == 404


# ----------- LAST TIME -----------

def test_exercises_include_the_sets_from_their_latest_workout(client):
    def exercise(name):
        body = {"name": name, "muscle_group": "Chest", "load_type": "external"}
        return client.post("/exercises", json=body).json()["id"]

    def log(performed_on, exercise_id, *reps):
        workout = client.post("/workouts", json={"performed_on": performed_on}).json()
        sets = [{"exercise_id": exercise_id, "weight": 100, "reps": r} for r in reps]
        assert client.post(f"/workouts/{workout['id']}/sets", json=sets).status_code == 200

    bench, dips, never = exercise("Bench Press"), exercise("Dips"), exercise("Fly")
    log("2026-12-20", bench, 6, 6, 5)
    log("2026-12-13", bench, 8)   # logged later, but it happened earlier
    log("2026-12-01", dips, 12)

    found = {e["id"]: (e["last_performed_on"], [s["reps"] for s in e["last_sets"]]) for e in client.get("/exercises").json()}
    assert found == {
        bench: ("2026-12-20", [6, 6, 5]),
        dips: ("2026-12-01", [12]),
        never: (None, []),
    }
    assert client.get(f"/exercises/{bench}").json()["last_performed_on"] == "2026-12-20"
