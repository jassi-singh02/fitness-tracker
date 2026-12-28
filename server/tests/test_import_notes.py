from datetime import date
import pytest
from sqlmodel import select
from import_notes import ImportProblem, NotesFile, import_notes
from models import Exercise, LoadType, MuscleGroup, SetEntry, Workout


def notes_file(**changes):
    data = {
        "exercises": [
            {"name": "Bench Press", "muscle_group": "Chest", "load_type": "external"},
            {"name": "Pull Up", "muscle_group": "Lats", "load_type": "bodyweight"},
            {"name": "Farmer Carry", "muscle_group": "Forearms", "load_type": "external", "measured_by": "time"},
        ],
        "workouts": [
            {"source": "note 001", "performed_on": "2022-02-17", "notes": "incline walk", "sets": [
                {"exercise": "Bench Press", "weight": 115, "reps": 8, "note": "hard"},
                {"exercise": "Pull Up", "weight": -30, "reps": 5},
                {"exercise": "Bench Press", "weight": 95, "reps": 10},
            ]},
            {"source": "note 002", "performed_on": "2022-02-19", "sets": [
                {"exercise": "Farmer Carry", "weight": 35.2, "duration_seconds": 120},
            ]},
        ],
    }
    return NotesFile.model_validate(data | changes)


def test_saves_workouts_and_sets_in_order(session):
    counts = import_notes(notes_file(), session)
    assert (counts["workouts"], counts["sets"], counts["exercises"]) == (2, 4, 3)

    first = session.exec(select(Workout).order_by(Workout.id)).first()
    assert (first.performed_on, first.notes) == (date(2022, 2, 17), "incline walk")
    sets = session.exec(select(SetEntry).where(SetEntry.workout_id == first.id).order_by(SetEntry.id)).all()
    assert [(s.weight, s.reps, s.note) for s in sets] == [(115, 8, "hard"), (-30, 5, None), (95, 10, None)]


def test_second_run_adds_nothing(session):
    import_notes(notes_file(), session)
    session.commit()
    counts = import_notes(notes_file(), session)
    assert (counts["workouts"], counts["exercises"], counts["skipped"]) == (0, 0, 2)
    assert len(session.exec(select(SetEntry)).all()) == 4


def test_skips_a_day_logged_in_the_app(session):
    session.add(Workout(performed_on=date(2022, 2, 17)))
    counts = import_notes(notes_file(), session)
    assert (counts["workouts"], counts["skipped"]) == (1, 1)


def test_reuses_an_exercise_whatever_its_capitals(session):
    session.add(Exercise(name="bench press", muscle_group=MuscleGroup.upper_chest, load_type=LoadType.external))
    assert import_notes(notes_file(), session)["exercises"] == 2
    assert session.exec(select(Exercise).where(Exercise.name == "bench press")).one().muscle_group == MuscleGroup.upper_chest


@pytest.mark.parametrize("existing", [
    {"load_type": LoadType.bodyweight},
    {"load_type": LoadType.external, "archived_at": date(2026, 1, 1)},
])
def test_stops_when_an_existing_exercise_does_not_fit(session, existing):
    session.add(Exercise(name="Bench Press", muscle_group=MuscleGroup.chest, **existing))
    with pytest.raises(ImportProblem, match="Bench Press"):
        import_notes(notes_file(), session)


@pytest.mark.parametrize("bad", [
    {"exercise": "Bench Press", "weight": 0, "reps": 8},
    {"exercise": "Farmer Carry", "weight": 35, "reps": 8},
    {"exercise": "Squat", "weight": 135, "reps": 8},
])
def test_says_which_set_is_wrong(session, bad):
    workouts = [{"source": "note 009", "performed_on": "2022-03-04", "sets": [{"exercise": "Bench Press", "weight": 45, "reps": 5}, {"exercise": "Farmer Carry", "weight": 9, "duration_seconds": 5}, bad]}]
    with pytest.raises(ImportProblem, match="note 009, 2022-03-04, set 3"):
        import_notes(notes_file(workouts=workouts), session)


def test_stops_on_two_workouts_with_one_date(session):
    day = {"source": "note 001", "performed_on": "2022-02-17", "sets": []}
    with pytest.raises(ImportProblem, match="2022-02-17"):
        import_notes(notes_file(workouts=[day, day]), session)
