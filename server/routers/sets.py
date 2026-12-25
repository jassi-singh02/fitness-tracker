from typing import Annotated
from fastapi import APIRouter, Body, HTTPException, Depends
from sqlmodel import SQLModel, Field, Session, select, col
from db import get_session
from routers.exercises import Exercise, LoadType, MeasuredBy
from models import SetEntryBase, SetEntry, SetEntryCreate, SetEntryResponse, SetEntryUpdate, Workout

router = APIRouter()

# helper function to check if the set matches input for the exercise
def check_exercise_fields(exercise: Exercise, weight: float | None, reps: int | None, duration_seconds: float | None):
    
    # check exercise measuredBy - elegant isn't it
    if exercise.measured_by == MeasuredBy.reps:
        needed, extra = "reps", "duration_seconds"
    else:
        needed, extra = "duration_seconds", "reps"

    values = {"reps": reps, "duration_seconds": duration_seconds}

    if values[needed] is None or values[extra] is not None:
        raise HTTPException(
            status_code=422,
            detail=f"This exercise is measured by {needed}, so send {needed} only (not {extra})",
        )

    # check exercise load_type - i decided that weight needs to have a value for external
    if (exercise.load_type == LoadType.external) and (weight is None):
        raise HTTPException(status_code=422, detail="Weight needs to have a value")

    if (exercise.load_type == LoadType.external) and (weight <= 0): # type: ignore
        raise HTTPException(status_code=422, detail="External load_type needs weight greater than 0")

# helper function to convert bodyweight sets with no weight to 0
def default_bodyweight(exercise: Exercise, weight: float | None) -> float | None:
    if exercise.load_type == LoadType.bodyweight and weight is None:
        return 0.0
    return weight
    

# helper function that checks one set and turns it into a table row, without saving it yet
def build_set(entry: SetEntryCreate, workout_id: int, session: Session) -> SetEntry:
    setExercise = session.get(Exercise, entry.exercise_id)

    if setExercise is None:
        raise HTTPException(status_code=422, detail="Invalid input, exercise not found")

    if setExercise.archived_at is not None:
        raise HTTPException(status_code=422, detail="Exercise is archived, can't add new set")

    # set validation checks for loadType and measuredBy
    weight = default_bodyweight(setExercise, entry.weight)
    check_exercise_fields(setExercise, weight, entry.reps, entry.duration_seconds)

    return SetEntry.model_validate(entry, update={"workout_id": workout_id, "weight": weight})

# takes a list, so "3 x 8 @ 235" is one request. All the sets are saved or none of them are
@router.post("/workouts/{workout_id}/sets", response_model=list[SetEntryResponse])
def create_sets(entries: Annotated[list[SetEntryCreate], Body(min_length=1)], workout_id: int, session: Session = Depends(get_session)):

    if session.get(Workout, workout_id) is None:
        raise HTTPException(status_code=404, detail="Invalid ID, workout not found")

    # every set gets checked before any are added, so one bad set stops the whole list
    newEntries = []
    for number, entry in enumerate(entries, start=1):
        try:
            newEntries.append(build_set(entry, workout_id, session))
        except HTTPException as exc:
            # say which set is the problem
            raise HTTPException(status_code=exc.status_code, detail=f"Set {number}: {exc.detail}")

    # one commit for the whole list = one transaction
    session.add_all(newEntries)
    session.commit()
    for newEntry in newEntries:
        session.refresh(newEntry)
    return newEntries

@router.get("/sets/{set_id}", response_model=SetEntryResponse)
def get_set(set_id: int, session: Session = Depends(get_session)):
    setEntry = session.get(SetEntry, set_id)

    if setEntry is None:
        raise HTTPException(status_code=404, detail="Invalid ID, set not found")

    return setEntry

@router.get("/exercises/{exercise_id}/sets", response_model=list[SetEntryResponse])
def get_sets(exercise_id: int, session: Session = Depends(get_session)):

    # good for the client, missing exercise gives 404 and exercise with no sets is []
    exercise = session.get(Exercise, exercise_id)
    if exercise is None:
        raise HTTPException(status_code=404, detail="Invalid ID, exercise not found")

    # we do a SQL query to extract from our table all the sets associated with the exercise
    query = select(SetEntry) # SELECT FROM SetEntry
    # match SetEntry FK to user inputted PK (exercise_id) and then do a JOIN with workout
    # so that for each row, we get the workout row whose ID matches with setEntry's FK workout_id
    query = query.where(SetEntry.exercise_id == exercise_id).join(Workout, col(SetEntry.workout_id) == col(Workout.id))
    # with this we can order the list by the workout.performed_on field
    query = query.order_by(col(Workout.performed_on).desc(), col(SetEntry.id).desc())
    return session.exec(query).all()

@router.patch("/sets/{set_id}", response_model=SetEntryResponse)
def edit_entry(set_id: int, updated_entry: SetEntryUpdate, session: Session = Depends(get_session)):

    stored_setEntry = session.get(SetEntry, set_id)

    if stored_setEntry is None:
        raise HTTPException(status_code=404, detail="Invalid ID, entry not found")

    setExercise = session.get(Exercise, stored_setEntry.exercise_id)

    if setExercise is None:
        raise HTTPException(status_code=404, detail="Exercise not found")

    updates = updated_entry.model_dump(exclude_unset=True)
    check_exercise_fields(setExercise, updates.get("weight", stored_setEntry.weight), updates.get("reps", stored_setEntry.reps), updates.get("duration_seconds", stored_setEntry.duration_seconds))

    for key, value in updates.items():
        setattr(stored_setEntry, key, value)

    stored_setEntry.weight = default_bodyweight(setExercise, stored_setEntry.weight)
    
    session.add(stored_setEntry)
    session.commit()
    session.refresh(stored_setEntry)
    return stored_setEntry

@router.delete("/sets/{set_id}", response_model=SetEntryResponse)
def delete_entry(set_id: int, session: Session = Depends(get_session)):
    deleted_set = session.get(SetEntry, set_id)

    if deleted_set is None:
        raise HTTPException(status_code=404, detail="Invalid ID, entry not found")

    session.delete(deleted_set)
    session.commit()
    return deleted_set