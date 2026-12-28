from collections import defaultdict
from collections.abc import Sequence
from fastapi import APIRouter, HTTPException, Depends
from datetime import date
from sqlalchemy import func
from sqlmodel import SQLModel, Field, Session, select, col
from db import get_session
from labels import count_main_groups, make_label
from models import Exercise, WorkoutBase, Workout, WorkoutCreate, WorkoutResponse, WorkoutUpdate, WorkoutDetailResponse, SetEntry, SetEntryResponse

router = APIRouter(prefix="/workouts")

# Packages up workouts to send back to the client, with their muscle group counts and labels.
# Takes a list so that listing 100 workouts is still only two extra queries.
def to_responses(workouts: Sequence[Workout], session: Session) -> list[WorkoutResponse]:

    # SELECT s.workout_id, e.muscle_group, COUNT(*) FROM set_entry s JOIN exercise e ON e.id = s.exercise_id
    # WHERE s.workout_id IN (...) GROUP BY s.workout_id, e.muscle_group
    query = (
        select(SetEntry.workout_id, Exercise.muscle_group, func.count())
        .join(Exercise, col(Exercise.id) == col(SetEntry.exercise_id))
        .where(col(SetEntry.workout_id).in_([workout.id for workout in workouts]))
        .group_by(col(SetEntry.workout_id), col(Exercise.muscle_group))
    )

    # {workout_id: {muscle: number of sets}}
    counts = defaultdict(dict)
    for workout_id, muscle, sets in session.exec(query):
        counts[workout_id][muscle] = sets

    # The first set of each exercise says when it was started
    query = (
        select(SetEntry.workout_id, Exercise.name)
        .join(Exercise, col(Exercise.id) == col(SetEntry.exercise_id))
        .where(col(SetEntry.workout_id).in_([workout.id for workout in workouts]))
        .group_by(col(SetEntry.workout_id), col(Exercise.id), col(Exercise.name))
        .order_by(func.min(SetEntry.id))
    )

    # {workout_id: [exercise names]}
    names = defaultdict(list)
    for workout_id, name in session.exec(query):
        names[workout_id].append(name)

    responses = []
    for workout in workouts:
        groups = count_main_groups(counts[workout.id])
        responses.append(WorkoutResponse(**workout.model_dump(), muscle_groups=groups, label=make_label(groups), exercises=names[workout.id]))
    return responses

# The same thing for just one workout
def to_response(workout: Workout, session: Session) -> WorkoutResponse:
    return to_responses([workout], session)[0]

@router.post("", response_model = WorkoutResponse)
def create_workout(workout: WorkoutCreate, session: Session = Depends(get_session)):
    newWorkout = Workout.model_validate(workout)
    session.add(newWorkout)
    session.commit()
    session.refresh(newWorkout)
    return to_response(newWorkout, session)

@router.get("/{workout_id}", response_model=WorkoutDetailResponse)
def get_workout(workout_id: int, session: Session = Depends(get_session)):
    workout = session.get(Workout, workout_id)
    if workout is None:
        raise HTTPException(status_code=404, detail="Invalid ID, workout not found")

    # SELECT * FROM set_entry WHERE workout_id = <the id> ORDER BY id
    query = select(SetEntry).where(SetEntry.workout_id == workout_id).order_by(col(SetEntry.id).asc())
    executedQuery = session.exec(query).all()
    
    # now we convert each item in that query list to a SetEntryResponse and put it in a list
    workoutSets = [SetEntryResponse.model_validate(entry) for entry in executedQuery]

    # package it up together with WorkoutDetailResponse now!
    return WorkoutDetailResponse(**to_response(workout, session).model_dump(), sets=workoutSets)


# this query can give you all workouts in a list or a filter for the performed_on date
@router.get("", response_model=list[WorkoutResponse])
def list_workouts(start: date | None = None, end: date | None = None, session: Session = Depends(get_session)):
    query = select(Workout) # translates to SELECT * FROM workout
    if start is not None:
        query = query.where(Workout.performed_on >= start) # WHERE performed_on >= start
    if end is not None:
        query = query.where(Workout.performed_on <= end) # AND performed_on <= end
    query = query.order_by(col(Workout.performed_on).desc(), col(Workout.id).desc()) # ORDER BY performed_on DESC, id DESC
    return to_responses(session.exec(query).all(), session) # runs that SQL query and adds the labels

@router.patch("/{workout_id}", response_model=WorkoutResponse)
def edit_workout(workout_id: int, workout: WorkoutUpdate, session: Session = Depends(get_session)):
    stored_workout = session.get(Workout, workout_id)

    if stored_workout is None:
        raise HTTPException(status_code=404, detail="Invalid ID, workout not found")

    updates = workout.model_dump(exclude_unset=True)

    if "performed_on" in updates and updates.get("performed_on") is None:
        raise HTTPException(status_code=422, detail="Invalid Input, workout needs performed_on date")
 
    # iterate through what the client sent us and set each attr in stored_workout accordingly
    for key, value in updates.items():
        setattr(stored_workout, key, value)
    
    session.add(stored_workout)
    session.commit()
    session.refresh(stored_workout)
    return to_response(stored_workout, session)

@router.delete("/{workout_id}", response_model=WorkoutResponse)
def delete_workout(workout_id: int, session: Session = Depends(get_session)):
    deleted_workout = session.get(Workout, workout_id)

    if deleted_workout is None:
        raise HTTPException(status_code=404, detail="Invalid ID, workout doesn't exist")
    
    # deleting the workout deletes its sets too, so get the label first
    response = to_response(deleted_workout, session)

    session.delete(deleted_workout)
    session.commit()
    return response