import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { formatDate, plural, today } from '../format'
import { useCreateWorkout, useWorkouts } from '../queries'
import type { Workout } from '../types'

export function WorkoutList() {
  const [date, setDate] = useState(today)
  const createWorkout = useCreateWorkout()
  const navigate = useNavigate()

  function start(event: FormEvent) {
    event.preventDefault()
    createWorkout.mutate(date, { onSuccess: (workout) => navigate(`/workouts/${workout.id}`) })
  }

  return (
    <>
      <h1>Workouts</h1>
      <form className="card" onSubmit={start} aria-label="Start a workout">
        <label className="field">
          <span>Date</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
        {createWorkout.isError && <p className="error" role="alert">{createWorkout.error.message}</p>}
        <button className="primary" disabled={createWorkout.isPending}>
          {createWorkout.isPending ? 'Starting...' : 'Start workout'}
        </button>
      </form>
      <List />
    </>
  )
}

function List() {
  const workouts = useWorkouts()

  if (workouts.isPending) return <p>Loading...</p>

  if (workouts.isError) return <p className="error" role="alert">{workouts.error.message}</p>

  if (workouts.data.length === 0) return <p>No workouts yet</p>

  return (
    <ul className="list">
      {workouts.data.map((workout) => (
        <li key={workout.id}>
          <Link className="list-row" to={`/workouts/${workout.id}`}>
            <strong>{workout.label ?? formatDate(workout.performed_on)}</strong>
            <span className="soft small">{describe(workout)}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

function describe(workout: Workout): string {
  const sets = workout.muscle_groups.reduce((total, group) => total + group.sets, 0)
  const setCount = sets === 0 ? 'No sets yet' : plural(sets, 'set')
  // Without a label the date is already the title
  return workout.label ? `${formatDate(workout.performed_on)}, ${setCount}` : setCount
}
