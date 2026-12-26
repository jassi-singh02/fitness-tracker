# One-time import of my old notes-app workouts, from the file notes-export/convert.py makes.
#
#   python import_notes.py ../notes-export/import.json          checks everything, saves nothing
#   python import_notes.py ../notes-export/import.json --save   saves it
#
# It writes to whatever DATABASE_URL points to, and prints that before doing anything.
import argparse
import json
from collections import Counter
from datetime import date
from fastapi import HTTPException
from pydantic import BaseModel
from sqlalchemy import func, make_url
from sqlmodel import Session, select
from models import Exercise, ExerciseCreate, SetEntryBase, SetEntryCreate, Workout
from routers.sets import build_set


class NoteSet(SetEntryBase):
    exercise: str

class NoteWorkout(BaseModel):
    source: str   # which note it came from, only used in messages
    performed_on: date
    notes: str | None = None
    sets: list[NoteSet]

class NotesFile(BaseModel):
    exercises: list[ExerciseCreate]
    workouts: list[NoteWorkout]


# Something in the file or the database needs a person to look at it. Nothing gets saved.
class ImportProblem(Exception):
    pass


# Uses the exercise the app already has, or adds it. Returns the exercise and whether it's new.
def find_or_add(wanted: ExerciseCreate, session: Session) -> tuple[Exercise, bool]:
    query = select(Exercise).where(func.lower(Exercise.name) == wanted.name.lower())
    found = session.exec(query).first()

    if found is None:
        new = Exercise.model_validate(wanted.model_dump(exclude={"secondary_muscle_groups"}))
        session.add(new)
        session.flush()   # gives it an id
        return new, True

    # An existing exercise keeps its own muscles, but its sets have to mean the same thing
    if (found.load_type, found.measured_by) != (wanted.load_type, wanted.measured_by):
        raise ImportProblem(f"{found.name} is already in the app with a different load type or measurement")
    if found.archived_at is not None:
        raise ImportProblem(f"{found.name} is archived in the app. Unarchive it first")
    return found, False


# Adds everything to the session without committing, so the caller decides whether to keep it.
# A date that already has a workout is skipped. That's what makes a second run add nothing.
def import_notes(data: NotesFile, session: Session) -> Counter:
    dates = [workout.performed_on for workout in data.workouts]
    repeated = [str(day) for day, times in Counter(dates).items() if times > 1]
    if repeated:
        raise ImportProblem(f"The file has more than one workout on {', '.join(repeated)}")

    taken = set(session.exec(select(Workout.performed_on)).all())
    to_add = [workout for workout in data.workouts if workout.performed_on not in taken]
    counts = Counter(skipped=len(data.workouts) - len(to_add))

    # Only the exercises the new workouts use
    used = {entry.exercise for workout in to_add for entry in workout.sets}
    ids = {}
    for wanted in data.exercises:
        if wanted.name in used:
            exercise, is_new = find_or_add(wanted, session)
            ids[wanted.name] = exercise.id
            counts["exercises"] += is_new

    for workout in to_add:
        row = Workout(performed_on=workout.performed_on, notes=workout.notes)
        session.add(row)
        session.flush()
        assert row.id is not None

        for number, entry in enumerate(workout.sets, start=1):
            where = f"{workout.source}, {workout.performed_on}, set {number}"
            if entry.exercise not in ids:
                raise ImportProblem(f"{where}: {entry.exercise} isn't in the file's exercise list")
            try:
                # the same checks as logging a set in the app
                new = SetEntryCreate(**entry.model_dump(exclude={"exercise"}), exercise_id=ids[entry.exercise])
                session.add(build_set(new, row.id, session))
            except HTTPException as exc:
                raise ImportProblem(f"{where}: {exc.detail}")
        session.flush()   # one workout at a time, so sets keep the order they were written in
        counts["workouts"] += 1
        counts["sets"] += len(workout.sets)
    return counts


def main():
    parser = argparse.ArgumentParser(description="Import old workouts from a notes file")
    parser.add_argument("file")
    parser.add_argument("--save", action="store_true", help="save it, instead of only checking")
    args = parser.parse_args()

    from db import create_db_and_tables, engine
    engine.echo = False   # thousands of lines of SQL would bury the result
    url = make_url(engine.url)
    print(f"Database: {url.database} on {url.host}")

    with open(args.file, encoding="utf-8") as file:
        data = NotesFile.model_validate(json.load(file))
    if args.save:
        create_db_and_tables()

    # Leaving this block without a commit undoes everything
    with Session(engine) as session:
        try:
            counts = import_notes(data, session)
        except ImportProblem as problem:
            raise SystemExit(f"Nothing was saved. {problem}")
        if args.save:
            session.commit()

    print("Saved:" if args.save else "Only a check, nothing was saved. It would add:")
    print(f"  {counts['workouts']} workouts, {counts['sets']} sets, {counts['exercises']} new exercises")
    print(f"  {counts['skipped']} workouts skipped, because the app already has one on that date")


if __name__ == "__main__":
    main()
