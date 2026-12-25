import { useState } from 'react'
import { Link } from 'react-router'
import { ExerciseForm } from '../components/ExerciseForm'
import { useExercises } from '../queries'

export function ExerciseList() {
  const exercises = useExercises()
  const [creating, setCreating] = useState(false)

  return (
    <>
      <h1>Exercises</h1>
      {creating
        ? <ExerciseForm onCreated={() => setCreating(false)} onCancel={() => setCreating(false)} />
        : <button className="primary" onClick={() => setCreating(true)}>New exercise</button>}
      <List query={exercises} />
    </>
  )
}

function List({ query }: { query: ReturnType<typeof useExercises> }) {
  if (query.isPending) return <p>Loading...</p>

  if (query.isError) return <p className="error" role="alert">{query.error.message}</p>

  // Archived exercises keep their history, but they don't belong in this list
  const active = query.data.filter((exercise) => exercise.archived_at === null)
  if (active.length === 0) return <p>No exercises yet</p>

  return (
    <ul className="list">
      {active.map((exercise) => (
        <li key={exercise.id}>
          <Link className="list-row" to={`/progress/${exercise.id}`}>
            <strong>{exercise.name}</strong>
            <span className="soft small">{[exercise.muscle_group, ...exercise.secondary_muscle_groups].join(', ')}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
