from collections import defaultdict
from collections.abc import Sequence
from fastapi import APIRouter, HTTPException, Depends
from pydantic import model_validator
from datetime import date
from sqlmodel import SQLModel, Field, Session, select, col
from sqlalchemy import delete, func
from db import get_session
from models import MuscleGroup, LoadType, MeasuredBy, Exercise, ExerciseBase, ExerciseSecondaryMuscle, ExerciseCreate, ExerciseResponse, ExerciseUpdate, ProgressResponse, SetEntry, SetEntryResponse, Workout
from progress import best_per_workout, pick_metric

router = APIRouter(prefix="/exercises")

# Packages up an exercise to send back to the client, including its secondary muscles and last sets.
def to_response(exercise: Exercise, session: Session) -> ExerciseResponse:
    return to_responses([exercise], session)[0]

# Takes a list so that the last sets are one query, no matter how many exercises there are
def to_responses(exercises: Sequence[Exercise], session: Session) -> list[ExerciseResponse]:
    last = get_last_sets([exercise.id for exercise in exercises], session)
    responses = []
    for exercise in exercises:
        performed_on, sets = last.get(exercise.id, (None, []))
        responses.append(ExerciseResponse(
            **exercise.model_dump(),
            secondary_muscle_groups=get_secondaries(exercise.id, session),
            last_performed_on=performed_on,
            last_sets=sets,
        ))
    return responses

# {exercise_id: (date, sets in the order they were done)} for the latest workout with each exercise.
# Exercises that were never done are left out.
def get_last_sets(exercise_ids: Sequence[int | None], session: Session) -> dict[int, tuple[date, list[SetEntryResponse]]]:
    # Number each exercise's workouts from newest to oldest. Sets from the same workout share a number.
    newest_first = func.dense_rank().over(
        partition_by=col(SetEntry.exercise_id),
        order_by=[col(Workout.performed_on).desc(), col(Workout.id).desc()],
    )
    ranked = (
        select(SetEntry.id, Workout.performed_on, newest_first.label("place"))
        .join(Workout, col(SetEntry.workout_id) == col(Workout.id))
        .where(col(SetEntry.exercise_id).in_(exercise_ids))
        .subquery()
    )
    query = (
        select(SetEntry, ranked.c.performed_on)
        .join(ranked, ranked.c.id == col(SetEntry.id))
        .where(ranked.c.place == 1)
        .order_by(col(SetEntry.id))
    )

    dates = {}
    sets = defaultdict(list)
    for entry, performed_on in session.exec(query):
        dates[entry.exercise_id] = performed_on
        sets[entry.exercise_id].append(SetEntryResponse.model_validate(entry))
    return {exercise_id: (dates[exercise_id], sets[exercise_id]) for exercise_id in dates}

# To get the secondary muscle groups as a helper function
def get_secondaries(exercise_id: int | None, session: Session) -> list[MuscleGroup]:

    rows = session.exec(
            select(ExerciseSecondaryMuscle.muscle_group)
            .where(ExerciseSecondaryMuscle.exercise_id == exercise_id)
        ).all()
    
    return [MuscleGroup(g) for g in rows]

# True once at least one set has been logged for this exercise
def has_sets(exercise_id: int, session: Session) -> bool:
    query = select(SetEntry.id).where(SetEntry.exercise_id == exercise_id)
    return session.exec(query).first() is not None

# Raises a 409 if a different exercise already has this name, ignoring case.
# The unique index is the real guarantee, this gives the client a message it can show.
def check_name_is_free(name: str, session: Session, own_id: int | None = None):
    query = select(Exercise).where(func.lower(Exercise.name) == func.lower(name))
    taken_by = session.exec(query).first()

    if taken_by is None or taken_by.id == own_id:
        return
    if taken_by.archived_at is not None:
        raise HTTPException(status_code=409, detail=f"{taken_by.name} already exists but is archived. Unarchive it to get its history back")
    raise HTTPException(status_code=409, detail=f"{taken_by.name} already exists")

@router.post("", response_model=ExerciseResponse)
def add_exercise(exercise: ExerciseCreate, session: Session = Depends(get_session)):
    check_name_is_free(exercise.name, session)

    newExercise = Exercise.model_validate(
        exercise.model_dump(exclude={"secondary_muscle_groups"})
    )
    session.add(newExercise)
    # to recieve an int ID for newExercise
    session.flush()
    assert newExercise.id is not None

    for group in exercise.secondary_muscle_groups:
        session.add(ExerciseSecondaryMuscle(exercise_id=newExercise.id, muscle_group=group))

    session.commit()
    session.refresh(newExercise)
    return to_response(newExercise, session)

# take a look at this request to make sure it's working
@router.get("", response_model=list[ExerciseResponse])
def list_exercises(muscle_group: MuscleGroup | None = None, include_archived: bool = False, session: Session = Depends(get_session)):
    # query parameter to filter for muscle groups or archived exercises
    query = select(Exercise)
    if muscle_group is not None:
        query = query.where(Exercise.muscle_group == muscle_group)
    if not include_archived:
        query = query.where(Exercise.archived_at == None)

    query = query.order_by(func.lower(Exercise.name))
    exercises = session.exec(query).all()
    return to_responses(exercises, session)

@router.get("/{exercise_id}", response_model=ExerciseResponse)
def get_exercise(exercise_id: int, session: Session = Depends(get_session)):
    exercise = session.get(Exercise, exercise_id)
    if exercise is None:
        raise HTTPException(status_code=404, detail="Invalid ID: Exercise not found")
    return to_response(exercise, session)


# Check again
@router.patch("/{exercise_id}", response_model=ExerciseResponse)
def edit_exercise(exercise_id: int, exercise: ExerciseUpdate, session: Session = Depends(get_session)):
    stored_exercise = session.get(Exercise, exercise_id)
    
    if stored_exercise is None:
        raise HTTPException(status_code=404, detail = "invalid id: exercise not found")

    # we only update the fields that the client sends us
    updates = exercise.model_dump(exclude_unset=True)
    new_groups = updates.pop("secondary_muscle_groups", None)

    if "name" in updates:
        check_name_is_free(updates["name"], session, own_id=exercise_id)

    # Switching between reps and time would leave old sets that no longer match the exercise
    new_measured_by = updates.get("measured_by", stored_exercise.measured_by)
    if new_measured_by != stored_exercise.measured_by and has_sets(exercise_id, session):
        raise HTTPException(status_code=409, detail="measured_by can't change once the exercise has sets")

    # Primary and secondary muscle group check
    final_primary = updates.get("muscle_group", stored_exercise.muscle_group)
    final_secondaries = new_groups if new_groups is not None else get_secondaries(exercise_id, session)

    if final_primary in final_secondaries:
        raise HTTPException(status_code=400, detail="The primary muscle group can't also be a secondary muscle group")
    
    if len(set(final_secondaries)) != len(final_secondaries):
        raise HTTPException(status_code=400, detail="secondary_muscle_groups has duplicates")

    for key, value in updates.items():
        setattr(stored_exercise, key, value)

    if new_groups is not None:
        session.exec(
            delete(ExerciseSecondaryMuscle).where(col(ExerciseSecondaryMuscle.exercise_id) == exercise_id)
        )
        for group in new_groups:
            session.add(ExerciseSecondaryMuscle(exercise_id=exercise_id, muscle_group=group))

    session.add(stored_exercise)
    session.commit()
    session.refresh(stored_exercise)
    return to_response(stored_exercise, session)

@router.delete("/{exercise_id}", response_model=ExerciseResponse)
def delete_exercise(exercise_id: int, session: Session = Depends(get_session)):
    deleted_exercise = session.get(Exercise, exercise_id)

    if deleted_exercise is None:
        raise HTTPException(status_code=404, detail = "invalid id: exercise not found")

    # if no sets exist for this exercise, go ahead with hard deleting it
    if not has_sets(exercise_id, session):
        response = to_response(deleted_exercise, session)

        session.exec(
            delete(ExerciseSecondaryMuscle).where(col(ExerciseSecondaryMuscle.exercise_id) == exercise_id)
        )

        session.delete(deleted_exercise)
        session.commit()
        return response
    
    # if they do, archive the exercise instead
    if deleted_exercise.archived_at is not None:
        raise HTTPException(status_code=409, detail = "the exercise is already archived and it has sets recorded. Can't be deleted")
    
    deleted_exercise.archived_at = date.today()
    session.add(deleted_exercise)
    session.commit()
    session.refresh(deleted_exercise)
    return to_response(deleted_exercise, session)

# one point per workout, oldest first, ready to draw as a line
@router.get("/{exercise_id}/progress", response_model=ProgressResponse)
def get_progress(exercise_id: int, session: Session = Depends(get_session)):
    exercise = session.get(Exercise, exercise_id)
    if exercise is None:
        raise HTTPException(status_code=404, detail="Invalid ID: Exercise not found")

    # each row is a set together with the workout it belongs to, because the date lives on the workout
    query = (
        select(SetEntry, Workout)
        .join(Workout, col(SetEntry.workout_id) == col(Workout.id))
        .where(SetEntry.exercise_id == exercise_id)
        .order_by(col(Workout.performed_on), col(Workout.id), col(SetEntry.id))
    )
    metric = pick_metric(exercise)
    points = best_per_workout(metric, session.exec(query))
    return ProgressResponse(exercise_id=exercise_id, metric=metric, points=points)
