import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useParams } from 'react-router'
import { Button } from '../components/Button'
import { Screen } from '../components/Screen'
import { ScreenHeader } from '../components/ScreenHeader'
import { SetControls } from '../components/SetControls'
import { SetLines } from '../components/SetLine'
import { SetNote } from '../components/SetNote'
import { Empty, ErrorState, Loading } from '../components/States'
import { explain, hasStatus } from '../errors'
import { formatSets, fullDay, today } from '../format'
import { useDeleteSet, useExercises, useLogSets, useSessions, useWorkout } from '../queries'
import { draftFromSet, emptyDraft, readDraft } from '../setDraft'
import type { Exercise, WorkoutDetail } from '../types'
import { groupByExercise, sessionBefore } from '../workoutMath'
import type { Session } from '../workoutMath'

// A second tap this soon after the first is a double tap, not another set
const DOUBLE_TAP_MS = 500

// Logs sets of one exercise, one at a time
export function AddSet() {
  const params = useParams()
  const workoutId = Number(params.id)
  const exerciseId = Number(params.exerciseId)
  const workout = useWorkout(workoutId)
  const exercises = useExercises()
  const history = useSessions(exerciseId)

  const exercise = exercises.data?.find((e) => e.id === exerciseId)
  // An older workout goes back to its Edit view, because that's where Add set was
  const back = { to: `/workouts/${workoutId}${workout.data?.performed_on === today() ? '' : '?edit=1'}`, label: 'Back to the workout' }

  if (!workout.data || !exercises.data) {
    const error = workout.error ?? exercises.error
    return (
      <Screen header={<ScreenHeader back={back} isExercise title={exercise?.name ?? (error ? 'Add set' : undefined)} />}>
        {!error && <Loading rows={2} />}
        {error && (hasStatus(error, 404)
          ? <ErrorState message="This workout doesn't exist anymore." />
          : <ErrorState message={explain(error)} onRetry={() => { void workout.refetch(); void exercises.refetch() }} />)}
      </Screen>
    )
  }
  if (!exercise || exercise.archived_at !== null) {
    return (
      <Screen header={<ScreenHeader back={back} isExercise title={exercise?.name ?? 'Add set'} />}>
        <ErrorState message={exercise ? "This exercise is archived, so it can't take new sets." : "This exercise doesn't exist anymore."} />
      </Screen>
    )
  }

  // The first set of the day starts from last time, so wait for that. If it can't load, start empty instead.
  const hasSets = workout.data.sets.some((set) => set.exercise_id === exerciseId)
  if (!hasSets && !history.sessions && !history.error) {
    return <Screen header={<ScreenHeader back={back} isExercise title={exercise.name} />}><Loading rows={2} /></Screen>
  }

  return (
    <LogSet
      key={`${workoutId} ${exerciseId}`}
      workout={workout.data} exercise={exercise} back={back}
      lastTime={history.sessions && (sessionBefore(history.sessions, workout.data) ?? null)}
      failed={history.error !== null}
    />
  )
}

type Props = {
  workout: WorkoutDetail
  exercise: Exercise
  back: { to: string; label: string }
  lastTime: Session | null | undefined   // null means this is the first time, undefined means not loaded
  failed: boolean
}

function LogSet({ workout, exercise, back, lastTime, failed }: Props) {
  const groups = groupByExercise(workout.sets)
  const place = groups.findIndex(([id]) => id === exercise.id)
  const sets = place === -1 ? [] : groups[place][1]

  // Starts from the last set today, or else the first set from last time, without copying the old note
  const [draft, setDraft] = useState(() => {
    const start = sets.at(-1) ?? lastTime?.sets[0]
    return start ? { ...draftFromSet(start), note: '' } : emptyDraft
  })
  const [mistake, setMistake] = useState<string | null>(null)
  const [logged, setLogged] = useState<number[]>([]) // the ids of sets logged on this visit, for Undo
  const [newId, setNewId] = useState<number>()       // the set that pops in. Undo clears it, so the one before doesn't pop again.
  const lastTap = useRef(-Infinity)
  const logSets = useLogSets(workout.id)
  const deleteSet = useDeleteSet()
  const busy = logSets.isPending || deleteSet.isPending
  const failure = logSets.error ?? deleteSet.error
  const error = mistake ?? (failure && explain(failure))

  function submit(event: FormEvent) {
    event.preventDefault()
    // On a fast connection the first tap is saved before the second one lands, so being busy isn't enough
    if (busy || event.timeStamp - lastTap.current < DOUBLE_TAP_MS) return
    const result = readDraft(exercise, draft)
    setMistake('error' in result ? result.error : null)
    if ('error' in result) return
    lastTap.current = event.timeStamp
    deleteSet.reset()
    logSets.mutate([{ exercise_id: exercise.id, ...result.values }], {
      onSuccess: (saved) => {
        setLogged((ids) => [...ids, ...saved.map((set) => set.id)])
        setNewId(saved.at(-1)?.id)
        // Keep the weight and reps for the next set
        setDraft((current) => ({ ...current, note: '' }))
      },
    })
  }

  function undo() {
    setMistake(null)
    setNewId(undefined)
    logSets.reset()
    deleteSet.mutate(logged[logged.length - 1], { onSuccess: () => setLogged((ids) => ids.slice(0, -1)) })
  }

  return (
    <Screen
      header={
        <ScreenHeader
          back={back} isExercise title={exercise.name}
          action={logged.length > 0 && <Button look="plain" disabled={busy} onClick={undo}>Undo</Button>}
        />
      }
      bottom={
        <form id="set-form" className="set-form" onSubmit={submit} aria-label="Log a set" noValidate>
          <LastTime exercise={exercise} lastTime={lastTime} failed={failed} />
          <SetControls exercise={exercise} draft={draft} onChange={setDraft} />
          {error && <p className="error" role="alert">{error}</p>}
          <Button look="main" large type="submit" disabled={busy}>
            {logSets.isPending ? 'Saving' : `Log set ${sets.length + 1}`}
          </Button>
        </form>
      }
    >
      {sets.length === 0 && <Empty>{workout.performed_on === today() ? 'No sets yet today' : 'No sets yet'}</Empty>}
      <div className="today-sets">
        <SetLines exercise={exercise} sets={sets} colorIndex={place === -1 ? groups.length : place} editable newId={newId} />
        {/* The key closes the field again after a set is logged */}
        <SetNote key={logged.length} draft={draft} onChange={setDraft} form="set-form" />
      </div>
    </Screen>
  )
}

function LastTime({ exercise, lastTime, failed }: Pick<Props, 'exercise' | 'lastTime' | 'failed'>) {
  if (lastTime) {
    return (
      <p className="last-time">
        <span>Last time, {fullDay(lastTime.date)}</span>
        <span>{formatSets(exercise, lastTime.sets)}</span>
      </p>
    )
  }
  if (lastTime === null) return <p className="last-time">First time</p>
  return <p className="last-time">{failed ? "Couldn't load last time" : 'Last time'}</p>
}
