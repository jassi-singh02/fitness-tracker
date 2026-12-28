import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { Button, ButtonLink } from '../components/Button'
import { Confirm } from '../components/Confirm'
import { Screen } from '../components/Screen'
import { ScreenHeader } from '../components/ScreenHeader'
import { SetLines } from '../components/SetLine'
import { Empty, ErrorState, Loading } from '../components/States'
import { explain, hasStatus } from '../errors'
import { dayOrToday, plural, today } from '../format'
import { useDeleteWorkout, useExercises, useWorkout } from '../queries'
import { groupByExercise, workoutName } from '../workoutMath'

const BACK = { to: '/workouts', label: 'All workouts' }

// What was done in one workout, and nothing else
export function WorkoutDetail() {
  const id = Number(useParams().id)
  const workout = useWorkout(id)
  const exercises = useExercises()
  const [search, setSearch] = useSearchParams()
  const [asking, setAsking] = useState(false)

  // Only when there's nothing to show. If a later re-fetch fails, keep the workout on screen.
  if (!workout.data || !exercises.data) {
    const error = workout.error ?? exercises.error
    return (
      <Screen header={<ScreenHeader back={BACK} title={error ? 'Workout' : undefined} />}>
        {!error && <Loading rows={5} />}
        {error && (hasStatus(error, 404)
          ? <ErrorState message="This workout doesn't exist anymore." />
          : <ErrorState message={explain(error)} onRetry={() => { void workout.refetch(); void exercises.refetch() }} />)}
      </Screen>
    )
  }

  const { performed_on, muscle_groups, notes, sets } = workout.data
  const isToday = performed_on === today()
  // Today's workout is always open. An older one opens with Edit, which is in the address so coming back keeps it.
  const editing = isToday || search.has('edit')
  // Counted from the sets, because those are on screen before the API has worked out the groups again
  const name = sets.length === 0 ? 'New workout' : workoutName(muscle_groups)

  return (
    <Screen
      header={
        <>
          <ScreenHeader
            back={BACK}
            title={name}
            subtitle={`${dayOrToday(performed_on)}, ${plural(sets.length, 'set')}`}
            action={isToday
              ? <ButtonLink look="plain" to="/workouts" replace>Finish</ButtonLink>
              : <Button look="plain" onClick={() => setSearch(editing ? {} : { edit: '1' }, { replace: true })}>{editing ? 'Done' : 'Edit'}</Button>}
          />
          {notes && <p className="workout-notes">{notes}</p>}
        </>
      }
      bottom={asking
        ? <DeleteWorkout id={id} setCount={sets.length} day={dayOrToday(performed_on)} onCancel={() => setAsking(false)} />
        : editing && <ButtonLink large to={`/workouts/${id}/add`}>Add exercise</ButtonLink>}
    >
      {sets.length === 0 && (
        <Empty>{editing ? 'Add your first exercise and it will show up here.' : 'No sets in this workout. Tap Edit to add some.'}</Empty>
      )}

      {groupByExercise(sets).map(([exerciseId, own], index) => {
        const exercise = exercises.data.find((e) => e.id === exerciseId)
        // Only missing for a moment, if the exercise was just added somewhere else
        if (!exercise) return null
        return (
          <section className="exercise" key={exerciseId} aria-label={exercise.name}>
            <div className="exercise-heading">
              <h2>{exercise.name}</h2>
              {/* The API refuses new sets for an archived exercise */}
              {editing && exercise.archived_at === null && (
                <ButtonLink look="orange-text" to={`/workouts/${id}/exercises/${exerciseId}`} aria-label={`Add set of ${exercise.name}`}>
                  Add set
                </ButtonLink>
              )}
            </div>
            <SetLines exercise={exercise} sets={own} colorIndex={index} editable />
          </section>
        )
      })}

      {editing && !asking && (
        <div className="page-end">
          <Button look="plain" danger onClick={() => setAsking(true)}>Delete workout</Button>
        </div>
      )}
    </Screen>
  )
}

// Asks first, because this also deletes every set and there's no undo
function DeleteWorkout({ id, setCount, day, onCancel }: { id: number; setCount: number; day: string; onCancel: () => void }) {
  const deleteWorkout = useDeleteWorkout()
  const navigate = useNavigate()
  const which = day === 'Today' ? "today's workout" : `the workout from ${day}`
  return (
    <Confirm
      question={`Delete ${which}${setCount > 0 ? ` and its ${plural(setCount, 'set')}` : ''}? This can't be undone.`}
      error={deleteWorkout.isError ? explain(deleteWorkout.error) : undefined}
      busy={deleteWorkout.isPending}
      // replace, so the back button doesn't return to a workout that's gone
      onDelete={() => deleteWorkout.mutate(id, { onSuccess: () => navigate('/workouts', { replace: true }) })}
      onCancel={onCancel}
    />
  )
}
