# Turns one exercise's sets into a progress line with one point per workout.
from collections.abc import Iterable
from models import Exercise, LoadType, MeasuredBy, ProgressMetric, ProgressPoint, SetEntry, Workout

# Epley gets unreliable above this many reps, so those points are flagged as rough
MAX_RELIABLE_REPS = 10


# Epley formula. A 1-rep set already is the max, so it's used as-is.
def estimate_1rm(weight: float, reps: int) -> float:
    if reps == 1:
        return weight
    return weight * (1 + reps / 30)


# What "getting better" means depends on the type of exercise
def pick_metric(exercise: Exercise) -> ProgressMetric:
    if exercise.measured_by == MeasuredBy.time:
        return ProgressMetric.longest_hold
    if exercise.load_type == LoadType.bodyweight:
        return ProgressMetric.added_weight
    return ProgressMetric.estimated_1rm


# One set's score, or None if the set doesn't have the numbers this metric needs
def score(metric: ProgressMetric, entry: SetEntry) -> float | None:
    if metric == ProgressMetric.longest_hold:
        return entry.duration_seconds
    if entry.reps is None or entry.weight is None:
        return None
    if metric == ProgressMetric.added_weight:
        return entry.weight
    return estimate_1rm(entry.weight, entry.reps)


# Keeps the best set of each workout. The points come out in the same order the workouts came in.
def best_per_workout(metric: ProgressMetric, rows: Iterable[tuple[SetEntry, Workout]]) -> list[ProgressPoint]:
    best: dict[int, ProgressPoint] = {}

    for entry, workout in rows:
        value = score(metric, entry)
        if value is None:
            continue

        current = best.get(entry.workout_id)
        if current is None or value > current.value:
            is_rough = metric == ProgressMetric.estimated_1rm and entry.reps > MAX_RELIABLE_REPS  # type: ignore
            best[entry.workout_id] = ProgressPoint(
                workout_id=entry.workout_id, performed_on=workout.performed_on, value=value, high_reps=is_rough,
            )

    # Round at the very end, so close sets are compared by their exact values
    for point in best.values():
        point.value = round(point.value, 1)
    return list(best.values())
