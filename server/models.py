from datetime import date
from enum import Enum
from typing import Annotated
from pydantic import FiniteFloat, StringConstraints, field_validator, model_validator
from sqlalchemy import CheckConstraint, Index, text
from sqlmodel import SQLModel, Field

# ---- Enums for the Exercise

# Is a design tradeoff for now, we have a specific list of muscles that is chosen for primary and secondary. Might switch to a lookup table
class MuscleGroup(str, Enum):
    chest = "Chest"                          # broad: any chest work, flat pressing
    upper_chest = "Upper Chest"              # incline press, low-to-high flyes
    lower_chest = "Lower Chest"              # decline press, dips
    serratus = "Serratus"                    # ab rollouts, scap push-ups

    # Back
    back = "Back"                            # broad: general back work
    lats = "Lats"                            # pulldowns, pull-ups
    teres_major = "Teres Major"              # pulldowns, rows
    rhomboids = "Rhomboids"                  # rows with a shoulder-blade squeeze
    traps = "Traps"                          # broad traps
    upper_traps = "Upper Traps"              # shrugs
    mid_traps = "Mid Traps"                  # wide-grip rows, face pulls
    lower_traps = "Lower Traps"              # Y-raises
    lower_back = "Lower Back"                # deadlifts, back extensions

    # Shoulders
    shoulders = "Shoulders"                  # broad: general shoulder work
    front_delts = "Front Delts"              # overhead press, front raises
    side_delts = "Side Delts"                # lateral raises
    rear_delts = "Rear Delts"                # reverse flyes, face pulls
    rotator_cuff = "Rotator Cuff"            # external rotations

    # Biceps
    biceps = "Biceps"                        # broad: curls
    brachialis = "Brachialis"                # hammer curls, reverse curls
    brachioradialis = "Brachioradialis"      # hammer and reverse curls

    # Triceps
    triceps = "Triceps"                      # broad: pushdowns, close-grip press
    triceps_long_head = "Triceps Long Head"  # overhead extensions
    triceps_lateral_head = "Triceps Lateral Head"  # pushdowns
    triceps_medial_head = "Triceps Medial Head"    # reverse-grip pushdowns

    # Forearms
    forearms = "Forearms"                    # broad: grip and wrist work
    forearm_flexors = "Forearm Flexors"      # wrist curls
    forearm_extensors = "Forearm Extensors"  # reverse wrist curls

    # Legs
    legs = "Legs"                            # broad: general leg work
    quads = "Quads"                          # squats, leg press, leg extensions
    hamstrings = "Hamstrings"                # leg curls, RDLs
    glutes = "Glutes"                        # hip thrusts, squats
    glute_medius = "Glute Medius"            # side-lying raises
    adductors = "Adductors"                  # adduction machine
    abductors = "Abductors"                  # abduction machine
    hip_flexors = "Hip Flexors"              # hanging leg raises, knee drives
    calves = "Calves"                        # standing calf raises
    soleus = "Soleus"                        # seated calf raises
    tibialis = "Tibialis"                    # tib raises

    # Core
    core = "Core"                            # broad: general core work
    abs = "Abs"                              # crunches, leg raises
    obliques = "Obliques"                    # side bends, woodchops
    deep_core = "Deep Core"                  # planks, dead bugs

    # Neck
    neck = "Neck"                            # neck curls and extensions

class MeasuredBy(str, Enum):
    time = "time"
    reps = "reps"

class LoadType(str, Enum):
    external = "external"
    bodyweight = "bodyweight"

# --- Exercise Models ----

# What a client can send as a name: spaces around it are trimmed, and it can't be blank
ExerciseName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]

class ExerciseSecondaryMuscle(SQLModel, table=True):
    exercise_id: int = Field(foreign_key="exercise.id", primary_key=True)
    muscle_group: MuscleGroup = Field(primary_key=True)

class ExerciseBase(SQLModel):
    name: str
    muscle_group: MuscleGroup
    load_type: LoadType
    measured_by: MeasuredBy = MeasuredBy.reps
    # reps being default value ^^
    archived_at: date | None = None

class Exercise(ExerciseBase, table=True):
    # "Bench Press" and "bench press" count as the same name
    __table_args__ = (Index("uq_exercise_name_lower", text("lower(name)"), unique=True),)
    id: int | None = Field(default=None, primary_key=True)

class ExerciseCreate(ExerciseBase):
    # The model that the client sends in w/o ID
    name: ExerciseName
    secondary_muscle_groups: list[MuscleGroup] = []

    # Pydantic runs this automatically on every POST, after the fields are filled in
    @model_validator(mode="after")
    def check_secondaries(self):
        # The primary can't also be a secondary
        if self.muscle_group in self.secondary_muscle_groups:
            raise ValueError("The primary muscle group can't also be a secondary muscle group")
        # A set drops repeats, so if it's shorter than the list, something was repeated
        if len(set(self.secondary_muscle_groups)) != len(self.secondary_muscle_groups):
            raise ValueError("secondary_muscle_groups has duplicates")
        # Validators must return the model when everything passes
        return self

class ExerciseResponse(ExerciseBase):
    # This is the model that is sent to the client on each route
    id: int
    secondary_muscle_groups: list[MuscleGroup]
    # worked out from the sets: what was done in the latest workout that has this exercise
    last_performed_on: date | None = None
    last_sets: list["SetEntryResponse"] = []

# This is for the patch route, everything is optional for the client to edit
# load_type is left out on purpose: changing it would change what past sets mean
class ExerciseUpdate(SQLModel):
    name: ExerciseName | None = None
    muscle_group: MuscleGroup | None = None
    measured_by: MeasuredBy | None = None
    archived_at: date | None = None
    secondary_muscle_groups: list[MuscleGroup] | None = None

    # Leaving a field out means "don't change it", but these can't be set to null.
    # This only runs on fields the client actually sent, so the None defaults are fine.
    @field_validator("name", "muscle_group", "measured_by")
    @classmethod
    def check_not_null(cls, value):
        if value is None:
            raise ValueError("This field can't be null")
        return value


# --- Workouts ----

# base model top inherit from
class WorkoutBase(SQLModel):
    performed_on: date = Field(default_factory=date.today)
    notes: str | None = None

# SQL table model for workouts
class Workout(WorkoutBase, table=True):
    id: int | None = Field(default=None, primary_key=True)

# the request body that the client sends to create a workout
class WorkoutCreate(WorkoutBase):
    pass

# how many of a workout's sets went to one main muscle group, like Chest or Back
class MainGroupCount(SQLModel):
    name: str
    sets: int

# the json response that we give to the client
# muscle_groups, label and exercises are worked out from the sets, the table doesn't have them
class WorkoutResponse(WorkoutBase):
    id: int
    muscle_groups: list[MainGroupCount]
    label: str | None
    exercises: list[str]   # names, in the order they were started

# the request body for PATCH to edit workouts
class WorkoutUpdate(SQLModel):
    performed_on: date | None = None
    notes: str | None = None

# --- Sets ----

# FiniteFloat is a float that can't be NaN or infinity
class SetEntryBase(SQLModel):
    weight: FiniteFloat | None = None
    reps: int | None = Field(default=None, gt=0)
    duration_seconds: FiniteFloat | None = Field(default=None, gt=0)
    note: str | None = None

class SetEntry(SetEntryBase, table=True):
    __tablename__ = "set_entry" # type: ignore
    # Exactly one of the two is filled: one side is null and the other isn't
    __table_args__ = (
        CheckConstraint("(reps IS NULL) <> (duration_seconds IS NULL)", name="ck_set_entry_reps_or_duration"),
    )
    id: int | None = Field(default=None, primary_key=True)
    exercise_id: int = Field(foreign_key="exercise.id", ondelete="RESTRICT")
    workout_id: int = Field(foreign_key="workout.id", ondelete="CASCADE")

class SetEntryCreate(SetEntryBase):
    exercise_id: int

class SetEntryResponse(SetEntryBase):
    id: int
    exercise_id: int
    workout_id: int

class SetEntryUpdate(SQLModel):
    weight: FiniteFloat | None = None
    reps: int | None = Field(default=None, gt=0)
    duration_seconds: FiniteFloat | None = Field(default=None, gt=0)
    note: str | None = None

# ExerciseResponse is defined before SetEntryResponse, so it needs a second look now that both exist
ExerciseResponse.model_rebuild()

# --- WorkoutDetailResponse ---

class WorkoutDetailResponse(WorkoutResponse):
    sets: list[SetEntryResponse]

# --- Progress ---

# which number the progress line shows, see "Progress, by exercise type" in the roadmap
class ProgressMetric(str, Enum):
    estimated_1rm = "estimated_1rm"   # lb
    added_weight = "added_weight"     # lb on top of bodyweight, negative means assisted
    longest_hold = "longest_hold"     # seconds

# the best set of one workout
class ProgressPoint(SQLModel):
    workout_id: int
    performed_on: date
    value: float
    high_reps: bool   # the 1RM came from more than 10 reps, so it's a rough estimate

class ProgressResponse(SQLModel):
    exercise_id: int
    metric: ProgressMetric
    points: list[ProgressPoint]
