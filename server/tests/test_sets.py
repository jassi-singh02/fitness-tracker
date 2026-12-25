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
        content=f'{{"exercise_id": {exercise_id}, "weight": {bad}, "reps": 5}}',
        headers={"Content-Type": "application/json"},
    )
    assert response.status_code == 422
    assert client.get(f"/workouts/{workout_id}").json()["sets"] == []
