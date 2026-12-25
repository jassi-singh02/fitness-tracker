import pytest
from progress import estimate_1rm


# ---------- the 1RM math ----------

@pytest.mark.parametrize("weight, reps, expected", [
    (165, 6, 198),      # 165 * (1 + 6/30)
    (100, 10, 133.33),
    (225, 1, 225),      # one rep IS the max, Epley alone would say 232.5
])
def test_estimate_1rm(weight, reps, expected):
    assert estimate_1rm(weight, reps) == pytest.approx(expected, abs=0.01)


# ---------- the endpoint ----------

def make_exercise(client, **overrides):
    body = {"name": "Bench Press", "muscle_group": "Chest", "load_type": "external", **overrides}
    return client.post("/exercises", json=body).json()["id"]


def log_day(client, exercise_id, performed_on, *sets):
    workout_id = client.post("/workouts", json={"performed_on": performed_on}).json()["id"]
    response = client.post(f"/workouts/{workout_id}/sets", json=[{"exercise_id": exercise_id, **s} for s in sets])
    assert response.status_code == 200, response.text
    return workout_id


def progress(client, exercise_id):
    response = client.get(f"/exercises/{exercise_id}/progress")
    assert response.status_code == 200, response.text
    return response.json()


def test_external_uses_the_best_1rm_of_each_workout(client):
    bench = make_exercise(client)
    # The best set isn't the heaviest one: 160 x 8 is 202.7, 165 x 6 is 198
    day = log_day(client, bench, "2026-12-01", {"weight": 165, "reps": 6}, {"weight": 160, "reps": 8})
    assert progress(client, bench) == {
        "exercise_id": bench,
        "metric": "estimated_1rm",
        "points": [{"workout_id": day, "performed_on": "2026-12-01", "value": 202.7, "high_reps": False}],
    }


def test_points_go_oldest_to_newest(client):
    bench = make_exercise(client)
    # Logged out of order on purpose
    log_day(client, bench, "2026-12-08", {"weight": 170, "reps": 1})
    log_day(client, bench, "2026-12-01", {"weight": 160, "reps": 1})
    assert [p["value"] for p in progress(client, bench)["points"]] == [160, 170]


def test_two_workouts_on_one_day_are_two_points(client):
    bench = make_exercise(client)
    first = log_day(client, bench, "2026-12-01", {"weight": 160, "reps": 1})
    second = log_day(client, bench, "2026-12-01", {"weight": 150, "reps": 1})
    assert [p["workout_id"] for p in progress(client, bench)["points"]] == [first, second]


# Epley is rough above 10 reps: the point stays, but it's marked
@pytest.mark.parametrize("reps, flagged", [(10, False), (11, True)])
def test_high_reps_are_flagged(client, reps, flagged):
    bench = make_exercise(client)
    log_day(client, bench, "2026-12-01", {"weight": 100, "reps": reps})
    [point] = progress(client, bench)["points"]
    assert point["high_reps"] is flagged


def test_flag_is_about_the_best_set_only(client):
    bench = make_exercise(client)
    log_day(client, bench, "2026-12-01", {"weight": 200, "reps": 5}, {"weight": 100, "reps": 15})
    [point] = progress(client, bench)["points"]
    assert point["value"] == 233.3
    assert point["high_reps"] is False


def test_bodyweight_uses_the_best_added_load(client):
    pullup = make_exercise(client, name="Pull-up", muscle_group="Lats", load_type="bodyweight")
    log_day(client, pullup, "2026-12-01", {"weight": -18, "reps": 8}, {"weight": -30, "reps": 12})
    log_day(client, pullup, "2026-12-08", {"reps": 15})
    log_day(client, pullup, "2026-12-15", {"weight": 25, "reps": 3}, {"weight": 10, "reps": 6})
    data = progress(client, pullup)
    assert data["metric"] == "added_weight"
    assert [p["value"] for p in data["points"]] == [-18, 0, 25]
    # No estimate involved, so high reps don't make it any less accurate
    assert not any(p["high_reps"] for p in data["points"])


@pytest.mark.parametrize("load_type", ["bodyweight", "external"])
def test_timed_uses_the_longest_hold(client, load_type):
    hold = make_exercise(client, name="Hold", measured_by="time", load_type=load_type)
    log_day(client, hold, "2026-12-01", {"weight": 50, "duration_seconds": 45}, {"weight": 25, "duration_seconds": 60})
    data = progress(client, hold)
    assert data["metric"] == "longest_hold"
    assert [p["value"] for p in data["points"]] == [60]


def test_only_this_exercise_counts(client):
    bench, squat = make_exercise(client), make_exercise(client, name="Squat", muscle_group="Quads")
    log_day(client, squat, "2026-12-01", {"weight": 300, "reps": 1})
    assert progress(client, bench)["points"] == []


def test_archived_exercise_keeps_its_progress(client):
    bench = make_exercise(client)
    log_day(client, bench, "2026-12-01", {"weight": 165, "reps": 6})
    client.delete(f"/exercises/{bench}")
    assert len(progress(client, bench)["points"]) == 1


def test_missing_exercise_returns_404(client):
    assert client.get("/exercises/999/progress").status_code == 404
