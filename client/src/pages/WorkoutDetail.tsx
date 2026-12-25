import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { SetForm } from '../components/SetForm'
import { SetRow } from '../components/SetRow'
import { formatDate, plural } from '../format'
import { useDeleteWorkout, useExercises, useWorkout } from '../queries'
import type { SetEntry, WorkoutDetail as Workout } from '../types'

export function WorkoutDetail() {
  const id = Number(useParams().id)
  const workout = useWorkout(id)
  const exercises = useExercises()

  if (workout.isPending || exercises.isPending) return <p>Loading...</p>

  // Only when there's nothing to show. If a later re-fetch fails, keep the workout on screen.
  if (!workout.data || !exercises.data) {
    return (
      <>
        <p className="error" role="alert">{(workout.error ?? exercises.error)?.message}</p>
        <Link to="/workouts">Back to workouts</Link>
      </>
    )
  }

  const { performed_on, label, notes, sets } = workout.data
  const date = formatDate(performed_on)

  return (
    <>
      <header>
        {/* The label comes from the API and updates after every set. Until then it's just the date. */}
        <h1 aria-live="polite">{label ?? date}</h1>
        {label && <p className="soft">{date}</p>}
        {notes && <p>{notes}</p>}
      </header>

      <SetForm
        key={id}
        workoutId={id}
        exercises={exercises.data.filter((e) => e.archived_at === null)}
        lastSet={sets.at(-1)}
      />

      {groupByExercise(sets).map(([exerciseId, exerciseSets]) => {
        const exercise = exercises.data.find((e) => e.id === exerciseId)
        // Only missing for a moment, if the exercise was just added somewhere else
        if (!exercise) return null
        return (
          <section key={exerciseId} aria-label={exercise.name}>
            <h2>{exercise.name}</h2>
            <ol className="list">
              {exerciseSets.map((set, index) => <SetRow key={set.id} number={index + 1} set={set} exercise={exercise} />)}
            </ol>
          </section>
        )
      })}

      <DeleteWorkout workout={workout.data} />
    </>
  )
}

// Keeps exercises in the order they were first done. Going back and forth between two still gives two groups.
function groupByExercise(sets: SetEntry[]): [number, SetEntry[]][] {
  const groups = new Map<number, SetEntry[]>()
  for (const set of sets) {
    groups.set(set.exercise_id, [...(groups.get(set.exercise_id) ?? []), set])
  }
  return [...groups]
}

// Asks first, because this also deletes every set and there's no undo
function DeleteWorkout({ workout }: { workout: Workout }) {
  const [asking, setAsking] = useState(false)
  const deleteWorkout = useDeleteWorkout()
  const navigate = useNavigate()

  if (!asking) {
    return <button className="quiet danger" onClick={() => setAsking(true)}>Delete workout</button>
  }
  return (
    <div className="card" role="group" aria-label="Delete workout">
      <p>
        {workout.sets.length > 0
          ? `Delete this workout and its ${plural(workout.sets.length, 'set')}? This can't be undone.`
          : "Delete this workout? This can't be undone."}
      </p>
      {deleteWorkout.isError && <p className="error" role="alert">{deleteWorkout.error.message}</p>}
      <div className="row">
        <button onClick={() => setAsking(false)}>Keep it</button>
        <button
          className="danger"
          disabled={deleteWorkout.isPending}
          // replace, so the back button doesn't return to a workout that's gone
          onClick={() => deleteWorkout.mutate(workout.id, { onSuccess: () => navigate('/workouts', { replace: true }) })}
        >
          Delete
        </button>
      </div>
    </div>
  )
}
