import pytest
from datetime import date
from sqlalchemy.exc import IntegrityError
from models import Exercise, SetEntry, Workout

# ---------- helpers ----------

def make_exercise(client, **overrides):
    # Bench Press unless overridden
    body = {"name": "Bench Press", "muscle_group": "Chest", "load_type": "external", **overrides}
    response = client.post("/exercises", json=body)
    assert response.status_code == 200, response.text
    return response.json()["id"]


def make_workout(client, performed_on="2026-12-01"):
    response = client.post("/workouts", json={"performed_on": performed_on})
    assert response.status_code == 200, response.text
    return response.json()["id"]


def log(client, workout_id, *sets):
    # Sends the sets as one list and returns the raw response, so tests can check failures too
    return client.post(f"/workouts/{workout_id}/sets", json=list(sets))


def saved_sets(client, workout_id):
    return client.get(f"/workouts/{workout_id}").json()["sets"]


# ---------- POST: a list of sets ----------

def test_log_one_set(client):
    bench, workout = make_exercise(client), make_workout(client)
    response = log(client, workout, {"exercise_id": bench, "weight": 165, "reps": 6, "note": "mag grip"})
    assert response.status_code == 200, response.text
    [saved] = response.json()
    assert saved == {
        "id": saved["id"], "workout_id": workout, "exercise_id": bench,
        "weight": 165, "reps": 6, "duration_seconds": None, "note": "mag grip",
    }


def test_log_several_sets_keeps_their_order(client):
    bench, workout = make_exercise(client), make_workout(client)
    row = make_exercise(client, name="Barbell Row", muscle_group="Lats")
    response = log(
        client, workout,
        {"exercise_id": bench, "weight": 165, "reps": 6},
        {"exercise_id": row, "weight": 135, "reps": 10},
        {"exercise_id": bench, "weight": 165, "reps": 5},
    )
    assert response.status_code == 200, response.text
    assert [(s["exercise_id"], s["reps"]) for s in response.json()] == [(bench, 6), (row, 10), (bench, 5)]
    # The workout shows them in the same order, with their ids climbing
    assert saved_sets(client, workout) == response.json()
    ids = [s["id"] for s in response.json()]
    assert ids == sorted(ids)


def test_one_bad_set_means_none_are_saved(client):
    bench, workout = make_exercise(client), make_workout(client)
    good = {"exercise_id": bench, "weight": 165, "reps": 6}
    response = log(client, workout, good, good, {**good, "weight": 0})
    assert response.status_code == 422
    # The message says which one to fix
    assert response.json()["detail"].startswith("Set 3:")
    assert saved_sets(client, workout) == []


def test_bad_field_names_the_set_it_is_in(client):
    bench, workout = make_exercise(client), make_workout(client)
    good = {"exercise_id": bench, "weight": 165, "reps": 6}
    response = log(client, workout, good, {**good, "reps": 0})
    assert response.status_code == 422
    assert response.json()["errors"][0]["field"] == "1.reps"   # counts from 0
    assert saved_sets(client, workout) == []


def test_empty_list_is_rejected(client):
    assert log(client, make_workout(client)).status_code == 422


def test_log_to_missing_workout_returns_404(client):
    response = log(client, 999, {"exercise_id": make_exercise(client), "weight": 165, "reps": 6})
    assert response.status_code == 404


def test_log_missing_exercise_returns_422(client):
    workout = make_workout(client)
    assert log(client, workout, {"exercise_id": 999, "weight": 165, "reps": 6}).status_code == 422


def test_log_archived_exercise_returns_422(client):
    old, workout = make_exercise(client, archived_at="2026-11-09"), make_workout(client)
    response = log(client, workout, {"exercise_id": old, "weight": 165, "reps": 6})
    assert response.status_code == 422
    assert "archived" in response.json()["detail"]


# ---------- POST: the rules for each type of exercise ----------

@pytest.mark.parametrize("measure", [
    {},                                     # neither
    {"duration_seconds": 30},               # the wrong one
    {"reps": 6, "duration_seconds": 30},    # both
])
def test_reps_exercise_needs_reps_only(client, measure):
    bench, workout = make_exercise(client), make_workout(client)
    assert log(client, workout, {"exercise_id": bench, "weight": 165, **measure}).status_code == 422


@pytest.mark.parametrize("measure", [{}, {"reps": 6}, {"reps": 6, "duration_seconds": 30}])
def test_timed_exercise_needs_duration_only(client, measure):
    plank = make_exercise(client, name="Plank", muscle_group="Abs", load_type="bodyweight", measured_by="time")
    workout = make_workout(client)
    assert log(client, workout, {"exercise_id": plank, **measure}).status_code == 422
    assert log(client, workout, {"exercise_id": plank, "duration_seconds": 60}).status_code == 200


@pytest.mark.parametrize("weight", [None, 0, -18])
def test_external_exercise_needs_weight_above_zero(client, weight):
    bench, workout = make_exercise(client), make_workout(client)
    assert log(client, workout, {"exercise_id": bench, "weight": weight, "reps": 6}).status_code == 422


# None is saved as 0, -18 is an 18 lb assist, 25 is 25 lb added
@pytest.mark.parametrize("sent, saved", [(None, 0), (0, 0), (-18, -18), (25, 25)])
def test_bodyweight_exercise_takes_any_weight(client, sent, saved):
    pullup, workout = make_exercise(client, name="Pull-up", load_type="bodyweight"), make_workout(client)
    response = log(client, workout, {"exercise_id": pullup, "weight": sent, "reps": 6})
    assert response.status_code == 200, response.text
    assert response.json()[0]["weight"] == saved


@pytest.mark.parametrize("measured_by, field", [("reps", "reps"), ("time", "duration_seconds")])
def test_reps_and_duration_must_be_above_zero(client, measured_by, field):
    exercise, workout = make_exercise(client, measured_by=measured_by), make_workout(client)
    assert log(client, workout, {"exercise_id": exercise, "weight": 50, field: 0}).status_code == 422


# ---------- GET, PATCH, DELETE ----------

@pytest.fixture
def bench_set(client):
    bench, workout = make_exercise(client), make_workout(client)
    return log(client, workout, {"exercise_id": bench, "weight": 165, "reps": 6}).json()[0]


def test_get_set(client, bench_set):
    response = client.get(f"/sets/{bench_set['id']}")
    assert response.status_code == 200
    assert response.json() == bench_set


def test_patch_set_changes_only_what_was_sent(client, bench_set):
    response = client.patch(f"/sets/{bench_set['id']}", json={"reps": 8})
    assert response.status_code == 200
    assert response.json() == {**bench_set, "reps": 8}


@pytest.mark.parametrize("change", [{"weight": 0}, {"weight": None}, {"reps": None}, {"duration_seconds": 30}])
def test_patch_set_follows_the_same_rules(client, bench_set, change):
    assert client.patch(f"/sets/{bench_set['id']}", json=change).status_code == 422
    assert client.get(f"/sets/{bench_set['id']}").json() == bench_set


def test_delete_set(client, bench_set):
    assert client.delete(f"/sets/{bench_set['id']}").json() == bench_set
    assert client.get(f"/sets/{bench_set['id']}").status_code == 404


def test_missing_set_returns_404(client):
    assert client.get("/sets/999").status_code == 404
    assert client.patch("/sets/999", json={"reps": 5}).status_code == 404
    assert client.delete("/sets/999").status_code == 404


# ---------- what happens to sets when their workout or exercise goes ----------

def test_deleting_a_workout_deletes_its_sets(client, bench_set):
    assert client.delete(f"/workouts/{bench_set['workout_id']}").status_code == 200
    assert client.get(f"/sets/{bench_set['id']}").status_code == 404


def test_deleting_an_exercise_with_sets_archives_it(client, bench_set):
    exercise_id = bench_set["exercise_id"]
    assert client.delete(f"/exercises/{exercise_id}").json()["archived_at"] is not None
    assert client.get(f"/exercises/{exercise_id}/sets").json() == [bench_set]
    # Already archived, so there's nothing left to do
    assert client.delete(f"/exercises/{exercise_id}").status_code == 409


# ---------- one exercise's history ----------

def test_history_is_newest_first(client):
    bench = make_exercise(client)
    # Logged out of order on purpose: the date decides, not the id
    newer, older = make_workout(client, "2026-12-08"), make_workout(client, "2026-12-01")
    log(client, newer, {"exercise_id": bench, "weight": 170, "reps": 5})
    log(client, older, {"exercise_id": bench, "weight": 165, "reps": 6})
    history = client.get(f"/exercises/{bench}/sets").json()
    assert [s["weight"] for s in history] == [170, 165]


def test_history_with_no_sets_is_empty_but_missing_exercise_is_404(client):
    assert client.get(f"/exercises/{make_exercise(client)}/sets").json() == []
    assert client.get("/exercises/999/sets").status_code == 404


# ---------- the CHECK in the database ----------

# The route refuses these first. This is the backstop for anything that skips the route.
@pytest.mark.parametrize("reps, duration_seconds", [(None, None), (8, 21)])
def test_database_refuses_sets_without_exactly_one_measure(session, reps, duration_seconds):
    exercise = Exercise(name="Bench Press", muscle_group="Chest", load_type="external")
    workout = Workout(performed_on=date(2026, 12, 1))
    session.add_all([exercise, workout])
    session.commit()

    session.add(SetEntry(exercise_id=exercise.id, workout_id=workout.id, weight=135,
                         reps=reps, duration_seconds=duration_seconds))
    with pytest.raises(IntegrityError):
        session.commit()
    session.rollback()


# ---------- numbers that aren't real numbers ----------

# Python's JSON reader accepts these, and 1e999 turns into infinity
@pytest.mark.parametrize("bad", ["NaN", "Infinity", "-Infinity", "1e999"])
def test_weight_must_be_a_real_number(client, bad):
    exercise_id = make_exercise(client, name="Pull-up", load_type="bodyweight")
    workout_id = make_workout(client)
    response = client.post(
        f"/workouts/{workout_id}/sets",
        content=f'[{{"exercise_id": {exercise_id}, "weight": {bad}, "reps": 5}}]',
        headers={"Content-Type": "application/json"},
    )
    assert response.status_code == 422
    assert client.get(f"/workouts/{workout_id}").json()["sets"] == []
