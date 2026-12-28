import { useNavigate, useParams } from 'react-router'
import { ExerciseHistory } from '../components/ExerciseHistory'
import { Screen } from '../components/Screen'
import { ScreenHeader } from '../components/ScreenHeader'
import { Select } from '../components/Select'
import { Empty, ErrorState, Loading } from '../components/States'
import { explain } from '../errors'
import { useExercises } from '../queries'
import { recentFirst } from '../workoutMath'

// The same view as one exercise, with a picker in place of the title
export function ProgressPage() {
  // The exercise is in the address, so refreshing or sharing the link keeps it
  const exerciseId = Number(useParams().exerciseId) || null
  const exercises = useExercises()
  const navigate = useNavigate()

  if (!exercises.data || exercises.data.length === 0) {
    return (
      <Screen tabs header={<ScreenHeader title="Progress" />}>
        {exercises.data && <Empty>Create an exercise and log it to see your progress here.</Empty>}
        {!exercises.data && (exercises.error
          ? <ErrorState message={explain(exercises.error)} onRetry={() => void exercises.refetch()} />
          : <Loading rows={4} />)}
      </Screen>
    )
  }

  // Until you pick one, it's whatever you did last
  const exercise = exercises.data.find((e) => e.id === exerciseId) ?? recentFirst(exercises.data)[0]

  return (
    <Screen
      tabs
      header={
        <header className="header">
          <h1 className="visually-hidden">Progress</h1>
          <div className="field picker">
            <Select aria-label="Exercise" value={exercise.id} onChange={(e) => navigate(`/progress/${e.target.value}`, { replace: true })}>
              {exercises.data.map((e) => (
                <option key={e.id} value={e.id}>{e.archived_at ? `${e.name} (archived)` : e.name}</option>
              ))}
            </Select>
          </div>
        </header>
      }
    >
      {/* The key starts fresh for each exercise, so a picked point doesn't carry over */}
      <ExerciseHistory key={exercise.id} exercise={exercise} />
    </Screen>
  )
}
