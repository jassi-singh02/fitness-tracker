// The sums behind the screens. Nothing here is stored, so none of it can go stale.
import type { Exercise, SetEntry, Workout } from './types'

export type WeightLine = { weight: number; sets: SetEntry[] }

// Everything done with one exercise in one workout
export type Session = { workoutId: number; date: string; sets: SetEntry[] }

// Exercises stay in the order they were started. Going back and forth between two still gives two groups.
export function groupByExercise(sets: SetEntry[]): [number, SetEntry[]][] {
  const groups = new Map<number, SetEntry[]>()
  for (const set of sets) {
    groups.set(set.exercise_id, [...(groups.get(set.exercise_id) ?? []), set])
  }
  return [...groups]
}

// One line per weight, in the order each weight was first used
export function groupByWeight(sets: SetEntry[]): WeightLine[] {
  const lines = new Map<number, SetEntry[]>()
  for (const set of sets) {
    const weight = set.weight ?? 0
    lines.set(weight, [...(lines.get(weight) ?? []), set])
  }
  return [...lines].map(([weight, sameWeight]) => ({ weight, sets: sameWeight }))
}

// Names a workout after every muscle group with at least 25% of the sets, like "Chest & Triceps".
// The API sends the groups with the most sets first.
export function workoutName(groups: Workout['muscle_groups']): string {
  const total = countSets(groups)
  const names = groups.filter((group) => group.sets >= total * 0.25).map((group) => group.name)
  return names.join(' & ') || 'New workout'
}

export function countSets(groups: Workout['muscle_groups']): number {
  return groups.reduce((total, group) => total + group.sets, 0)
}

// Epley formula, the same as server/progress.py. A 1-rep set already is the max.
export function estimatedMax(weight: number, reps: number): number {
  return reps === 1 ? weight : weight * (1 + reps / 30)
}

// The formula gets unreliable above this many reps, so those are called rough
const MAX_RELIABLE_REPS = 10

// What "better" means: longest hold, most reps at bodyweight, or the highest estimated max
export function score(exercise: Exercise, set: SetEntry): number {
  if (exercise.measured_by === 'time') return set.duration_seconds ?? 0
  if (exercise.load_type === 'bodyweight') return set.reps ?? 0
  return estimatedMax(set.weight ?? 0, set.reps ?? 0)
}

export function isRough(exercise: Exercise, set: SetEntry): boolean {
  return exercise.measured_by === 'reps' && exercise.load_type === 'external' && (set.reps ?? 0) > MAX_RELIABLE_REPS
}

// The first one wins a tie. There has to be at least one set.
export function bestSet(exercise: Exercise, sets: SetEntry[]): SetEntry {
  return sets.reduce((best, set) => (score(exercise, set) > score(exercise, best) ? set : best))
}

// Turns one exercise's sets into sessions, newest first. A set only knows its workout, so the date comes from there.
export function toSessions(sets: SetEntry[], workouts: Workout[]): Session[] {
  const byWorkout = new Map<number, SetEntry[]>()
  for (const set of sets.toSorted((a, b) => a.id - b.id)) {
    byWorkout.set(set.workout_id, [...(byWorkout.get(set.workout_id) ?? []), set])
  }
  // The workouts already come newest first
  return workouts.flatMap((workout) => {
    const done = byWorkout.get(workout.id)
    return done ? [{ workoutId: workout.id, date: workout.performed_on, sets: done }] : []
  })
}

// "Last time" for a workout: the newest session that came before it
export function sessionBefore(sessions: Session[], workout: Pick<Workout, 'id' | 'performed_on'>): Session | undefined {
  return sessions.find(({ date, workoutId }) =>
    date < workout.performed_on || (date === workout.performed_on && workoutId < workout.id))
}

// The unfinished workout. The API doesn't store "finished", so the newest one from today counts all day.
export function findCurrent(workouts: Workout[], today: string): Workout | undefined {
  return workouts.find((workout) => workout.performed_on === today)
}

// Exercises you did lately come first, then the ones you never did. The API already sorts by name, which breaks ties.
export function recentFirst(exercises: Exercise[]): Exercise[] {
  return exercises.toSorted((a, b) => (b.last_performed_on ?? '').localeCompare(a.last_performed_on ?? ''))
}
