import { Link, useNavigate, useParams } from 'react-router'
import { ProgressChart } from '../components/ProgressChart'
import { formatDate, formatProgress } from '../format'
import { useExercises, useProgress } from '../queries'

export function ProgressPage() {
  // The exercise is in the address, so refreshing or sharing the link keeps it
  const exerciseId = Number(useParams().exerciseId) || null
  const exercises = useExercises()
  const navigate = useNavigate()

  if (exercises.isPending) return <p>Loading...</p>

  if (!exercises.data) return <p className="error" role="alert">{exercises.error?.message}</p>

  if (exercises.data.length === 0) {
    return (
      <>
        <h1>Progress</h1>
        <p>No exercises yet. <Link to="/exercises">Create one</Link> to start tracking it.</p>
      </>
    )
  }

  return (
    <>
      <h1>Progress</h1>
      <label className="field">
        <span>Exercise</span>
        <select value={exerciseId ?? ''} onChange={(e) => navigate(`/progress/${e.target.value}`, { replace: true })}>
          <option value="" disabled>Pick one</option>
          {exercises.data.map((e) => (
            <option key={e.id} value={e.id}>{e.archived_at ? `${e.name} (archived)` : e.name}</option>
          ))}
        </select>
      </label>
      {/* The key starts the chart fresh for each exercise, so a picked point doesn't carry over */}
      {exerciseId !== null && <ExerciseProgress key={exerciseId} exerciseId={exerciseId} />}
    </>
  )
}

function ExerciseProgress({ exerciseId }: { exerciseId: number }) {
  const progress = useProgress(exerciseId)

  if (progress.isPending) return <p>Loading...</p>

  if (!progress.data) return <p className="error" role="alert">{progress.error?.message}</p>

  const { metric, points } = progress.data
  if (points.length === 0) return <p>No sets logged yet</p>

  return (
    <>
      <ProgressChart metric={metric} points={points} />
      {/* The same numbers as text, newest first */}
      <ul className="list" aria-label="Every workout">
        {points.toReversed().map((point) => (
          <li key={point.workout_id}>
            <Link className="list-row" to={`/workouts/${point.workout_id}`}>
              <strong>{formatProgress(metric, point.value)}{point.high_reps ? ' (rough)' : ''}</strong>
              <span className="soft small">{formatDate(point.performed_on)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
