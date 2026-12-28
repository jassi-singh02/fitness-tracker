import { useParams } from 'react-router'
import { ButtonLink } from '../components/Button'
import { ListRow } from '../components/ListRow'
import { Screen } from '../components/Screen'
import { ScreenHeader } from '../components/ScreenHeader'
import { Empty, ErrorState, Loading } from '../components/States'
import { explain, hasStatus } from '../errors'
import { formatSets, today } from '../format'
import { useExercises, useWorkout } from '../queries'
import { recentFirst } from '../workoutMath'

// Picks an exercise to start in this workout
export function AddExercise() {
  const id = Number(useParams().id)
  const workout = useWorkout(id)
  const exercises = useExercises()

  const back = { to: `/workouts/${id}${workout.data?.performed_on === today() ? '' : '?edit=1'}`, label: 'Back to the workout' }
  const header = <ScreenHeader back={back} title="Add exercise" />

  if (!workout.data || !exercises.data) {
    const error = workout.error ?? exercises.error
    return (
      <Screen header={header}>
        {!error && <Loading />}
        {error && (hasStatus(error, 404)
          ? <ErrorState message="This workout doesn't exist anymore." />
          : <ErrorState message={explain(error)} onRetry={() => { void workout.refetch(); void exercises.refetch() }} />)}
      </Screen>
    )
  }

  const started = new Set(workout.data.sets.map((set) => set.exercise_id))
  const active = exercises.data.filter((exercise) => exercise.archived_at === null)
  const choices = recentFirst(active.filter((exercise) => !started.has(exercise.id)))

  return (
    <Screen header={header} bottom={<ButtonLink large to={`/workouts/${id}/new-exercise`}>New exercise</ButtonLink>}>
      {choices.length === 0 && (
        <Empty>{active.length === 0 ? 'Create your first exercise to log it here.' : 'Every exercise is already in this workout.'}</Empty>
      )}
      <ul className="list picks">
        {choices.map((exercise) => (
          <ListRow
            key={exercise.id} title={exercise.name}
            detail={exercise.last_sets.length > 0 ? formatSets(exercise, exercise.last_sets) : 'First time'}
            // replace, so going back from Add set skips this list
            to={`/workouts/${id}/exercises/${exercise.id}`} replace
          />
        ))}
      </ul>
    </Screen>
  )
}
