import { useParams } from 'react-router'
import { ButtonLink } from '../components/Button'
import { ExerciseHistory } from '../components/ExerciseHistory'
import { Screen } from '../components/Screen'
import { ScreenHeader } from '../components/ScreenHeader'
import { ErrorState, Loading } from '../components/States'
import { explain } from '../errors'
import { useExercises } from '../queries'

const BACK = { to: '/exercises', label: 'All exercises' }

export function ExerciseDetail() {
  const id = Number(useParams().exerciseId)
  const exercises = useExercises()
  const exercise = exercises.data?.find((e) => e.id === id)

  if (!exercise) {
    const failed = exercises.data || exercises.error
    return (
      <Screen header={<ScreenHeader back={BACK} title={failed ? 'Exercise' : undefined} />}>
        {exercises.data && <ErrorState message="This exercise doesn't exist anymore." />}
        {!exercises.data && exercises.error && <ErrorState message={explain(exercises.error)} onRetry={() => void exercises.refetch()} />}
        {!failed && <Loading rows={4} />}
      </Screen>
    )
  }

  return (
    <Screen
      header={
        <ScreenHeader
          back={BACK} title={exercise.name}
          subtitle={[exercise.muscle_group, ...exercise.secondary_muscle_groups].join(', ')}
          action={<ButtonLink look="plain" to={`/exercises/${id}/edit`}>Edit</ButtonLink>}
        />
      }
    >
      <ExerciseHistory key={id} exercise={exercise} />
    </Screen>
  )
}
