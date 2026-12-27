import { useNavigate, useParams } from 'react-router'
import { ExerciseForm } from '../components/ExerciseForm'
import { useCreateExercise, useExercises } from '../queries'

// Opened from Exercises, or from inside a workout. Then the new exercise is ready to log right away.
export function NewExercise() {
  const workoutId = useParams().id
  const exercises = useExercises()
  const createExercise = useCreateExercise()
  const navigate = useNavigate()

  return (
    <ExerciseForm
      title="New exercise"
      back={workoutId ? { to: `/workouts/${workoutId}/add`, label: 'Back to Add exercise' } : { to: '/exercises', label: 'All exercises' }}
      exercises={exercises.data ?? []}
      saving={createExercise.isPending}
      error={createExercise.error}
      onSave={(values) => createExercise.mutate(values, {
        onSuccess: (created) =>
          navigate(workoutId ? `/workouts/${workoutId}/exercises/${created.id}` : '/exercises', { replace: true }),
      })}
    />
  )
}
