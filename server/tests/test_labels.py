import pytest
from labels import MAIN_GROUPS, count_main_groups, make_label
from models import MuscleGroup

M = MuscleGroup


# ---------- the lookup ----------

def test_every_muscle_is_in_exactly_one_main_group():
    listed = [muscle for muscles in MAIN_GROUPS.values() for muscle in muscles]
    assert sorted(listed) == sorted(MuscleGroup)


# ---------- the label rule, on its own ----------

def label(counts):
    return make_label(count_main_groups(counts))


def test_group_under_25_percent_is_left_out():
    # The roadmap's example: Shoulders is 2 of 23 sets, 9%
    assert label({M.back: 12, M.biceps: 9, M.shoulders: 2}) == "Back & Biceps"


def test_exactly_25_percent_is_named():
    assert label({M.chest: 3, M.triceps: 1}) == "Chest & Triceps"


def test_just_under_25_percent_is_not_named():
    assert label({M.chest: 10, M.triceps: 3}) == "Chest"   # 3 of 13 is 23%


def test_even_three_way_day_names_all_three_by_name():
    assert label({M.triceps: 8, M.chest: 8, M.shoulders: 8}) == "Chest, Shoulders & Triceps"


def test_most_sets_comes_first():
    assert label({M.chest: 4, M.triceps: 6}) == "Triceps & Chest"


def test_rolls_up_before_the_25_percent_rule():
    # Each back muscle is only 20% alone, but together they're 60%
    counts = {M.lats: 2, M.rhomboids: 2, M.traps: 2, M.biceps: 4}
    assert label(counts) == "Back & Biceps"
    assert label({M.lats: 1, M.rhomboids: 1, M.traps: 1, M.mid_traps: 1, M.lower_back: 1}) == "Back"


def test_no_sets_means_no_label():
    assert label({}) is None


def test_no_label_when_nothing_reaches_25_percent():
    assert label({M.chest: 1, M.back: 1, M.legs: 1, M.abs: 1, M.neck: 1}) is None


# ---------- through the API ----------

@pytest.fixture
def push_day(client):
    # 3 chest sets and 2 triceps sets. Bench also lists triceps as a secondary.
    workout = client.post("/workouts", json={"performed_on": "2026-12-01"}).json()["id"]
    bench = client.post("/exercises", json={
        "name": "Incline Bench Press", "muscle_group": "Upper Chest", "load_type": "external",
        "secondary_muscle_groups": ["Triceps", "Front Delts"],
    }).json()["id"]
    pushdown = client.post("/exercises", json={
        "name": "Pushdown", "muscle_group": "Triceps Lateral Head", "load_type": "external",
    }).json()["id"]
    sets = [{"exercise_id": bench, "weight": 135, "reps": 8}] * 3 + [{"exercise_id": pushdown, "weight": 50, "reps": 10}] * 2
    assert client.post(f"/workouts/{workout}/sets", json=sets).status_code == 200
    return workout


PUSH_GROUPS = [{"name": "Chest", "sets": 3}, {"name": "Triceps", "sets": 2}]


def test_workout_detail_has_label_and_counts(client, push_day):
    data = client.get(f"/workouts/{push_day}").json()
    assert data["label"] == "Chest & Triceps"
    # Secondaries never count, so there's no Shoulders and Triceps is only 2
    assert data["muscle_groups"] == PUSH_GROUPS
    assert len(data["sets"]) == 5


def test_new_workout_has_no_label_yet(client):
    data = client.post("/workouts", json={}).json()
    assert data["label"] is None
    assert data["muscle_groups"] == []
    assert client.get(f"/workouts/{data['id']}").json()["label"] is None


def test_list_gives_each_workout_its_own_label(client, push_day):
    empty = client.post("/workouts", json={"performed_on": "2026-12-02"}).json()["id"]
    data = client.get("/workouts").json()
    assert [(w["id"], w["label"]) for w in data] == [(empty, None), (push_day, "Chest & Triceps")]
    assert data[1]["muscle_groups"] == PUSH_GROUPS


def test_edit_and_delete_responses_have_the_label(client, push_day):
    assert client.patch(f"/workouts/{push_day}", json={"notes": "good"}).json()["label"] == "Chest & Triceps"
    assert client.delete(f"/workouts/{push_day}").json()["label"] == "Chest & Triceps"


def test_label_follows_the_sets(client, push_day):
    for s in client.get(f"/workouts/{push_day}").json()["sets"]:
        if s["weight"] == 50:
            client.delete(f"/sets/{s['id']}")
    assert client.get(f"/workouts/{push_day}").json()["label"] == "Chest"
