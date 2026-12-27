import { useNavigate, useParams } from 'react-router'
import { ExerciseForm } from '../components/ExerciseForm'
import { Screen } from '../components/Screen'
import { ScreenHeader } from '../components/ScreenHeader'
import { ErrorState, Loading } from '../components/States'
import { explain } from '../errors'
import { useExercises, useUpdateExercise } from '../queries'

export function EditExercise() {
  const id = Number(useParams().exerciseId)
  const exercises = useExercises()
  const updateExercise = useUpdateExercise(id)
  const navigate = useNavigate()

  const exercise = exercises.data?.find((e) => e.id === id)
  const back = { to: `/exercises/${id}`, label: 'Back to the exercise' }

  if (!exercises.data || !exercise) {
    return (
      <Screen header={<ScreenHeader back={back} title="Edit exercise" />}>
        {exercises.data && <ErrorState message="This exercise doesn't exist anymore." />}
        {!exercises.data && (exercises.error
          ? <ErrorState message={explain(exercises.error)} onRetry={() => void exercises.refetch()} />
          : <Loading rows={4} />)}
      </Screen>
    )
  }

  return (
    <ExerciseForm
      key={id}
      title="Edit exercise" back={back}
      exercise={exercise} exercises={exercises.data}
      saving={updateExercise.isPending}
      error={updateExercise.error}
      // load_type never changes, so it isn't sent
      onSave={({ name, muscle_group, secondary_muscle_groups, measured_by }) => updateExercise.mutate(
        { name, muscle_group, secondary_muscle_groups, measured_by },
        { onSuccess: () => navigate(back.to, { replace: true }) },
      )}
    />
  )
}
