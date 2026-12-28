import { useState } from 'react'
import type { FormEvent } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { Button } from '../components/Button'
import { Confirm } from '../components/Confirm'
import { Screen } from '../components/Screen'
import { ScreenHeader } from '../components/ScreenHeader'
import { SetControls } from '../components/SetControls'
import { SetLines } from '../components/SetLine'
import { SetNote } from '../components/SetNote'
import { ErrorState, Loading } from '../components/States'
import { explain, hasStatus } from '../errors'
import { formatSet } from '../format'
import { useDeleteSet, useExercises, useUpdateSet, useWorkout } from '../queries'
import { draftFromSet, readDraft } from '../setDraft'
import type { Exercise, SetEntry, WorkoutDetail } from '../types'
import { groupByExercise } from '../workoutMath'

// Add set, but filled in with a set that's already logged
export function EditSet() {
  const params = useParams()
  const workoutId = Number(params.id)
  const workout = useWorkout(workoutId)
  const exercises = useExercises()
  const location = useLocation()

  // Back to whichever screen the circle was tapped on
  const from = (location.state as { from?: string } | null)?.from ?? `/workouts/${workoutId}`
  const set = workout.data?.sets.find((s) => s.id === Number(params.setId))
  const exercise = exercises.data?.find((e) => e.id === set?.exercise_id)

  if (workout.data && set && exercise) return <Fields key={set.id} workout={workout.data} set={set} exercise={exercise} from={from} />

  const error = workout.error ?? exercises.error
  const gone = hasStatus(error, 404) || (workout.data && exercises.data)
  return (
    <Screen header={<ScreenHeader back={{ to: from, label: 'Back' }} isExercise title={gone || error ? 'Edit set' : undefined} />}>
      {gone && <ErrorState message="This set doesn't exist anymore." />}
      {!gone && !error && <Loading rows={2} />}
      {!gone && error && <ErrorState message={explain(error)} onRetry={() => { void workout.refetch(); void exercises.refetch() }} />}
    </Screen>
  )
}

function Fields({ workout, set, exercise, from }: { workout: WorkoutDetail; set: SetEntry; exercise: Exercise; from: string }) {
  const [draft, setDraft] = useState(() => draftFromSet(set))
  const [mistake, setMistake] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)
  const updateSet = useUpdateSet(set.id)
  const deleteSet = useDeleteSet()
  const navigate = useNavigate()

  const groups = groupByExercise(workout.sets)
  const place = groups.findIndex(([id]) => id === exercise.id)
  const error = mistake ?? (updateSet.error && explain(updateSet.error))
  const goBack = () => navigate(from, { replace: true })

  function submit(event: FormEvent) {
    event.preventDefault()
    if (updateSet.isPending) return
    const result = readDraft(exercise, draft)
    setMistake('error' in result ? result.error : null)
    if ('error' in result) return
    updateSet.mutate(result.values, { onSuccess: goBack })
  }

  return (
    <Screen
      header={
        <ScreenHeader
          back={{ to: from, label: 'Back' }} isExercise title={exercise.name}
          action={!asking && <Button look="plain" danger disabled={updateSet.isPending} onClick={() => setAsking(true)}>Delete set</Button>}
        />
      }
      bottom={asking
        ? (
          <Confirm
            question={`Delete this set of ${formatSet(exercise, set)}?`}
            error={deleteSet.error ? explain(deleteSet.error) : undefined}
            busy={deleteSet.isPending}
            // Not mutate's own onSuccess: that's skipped once this screen is gone, and it goes as soon as the set does
            onDelete={() => deleteSet.mutateAsync(set.id).then(goBack, () => {})}
            onCancel={() => setAsking(false)}
          />
        )
        : (
          <form id="set-form" className="set-form" onSubmit={submit} aria-label="Edit set" noValidate>
            <SetControls exercise={exercise} draft={draft} onChange={setDraft} />
            {error && <p className="error" role="alert">{error}</p>}
            <Button look="main" large type="submit" disabled={updateSet.isPending}>{updateSet.isPending ? 'Saving' : 'Save'}</Button>
          </form>
        )}
    >
      <div className="today-sets">
        <SetLines exercise={exercise} sets={groups[place][1]} colorIndex={place} currentId={set.id} />
        <SetNote draft={draft} onChange={setDraft} form="set-form" />
      </div>
    </Screen>
  )
}
