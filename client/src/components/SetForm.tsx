import { useState } from 'react'
import type { FormEvent } from 'react'
import { formatSet, plural } from '../format'
import { useLogSets } from '../queries'
import { draftFromSet, emptyDraft, readDraft } from '../setDraft'
import type { Exercise, SetEntry } from '../types'
import { ExerciseForm } from './ExerciseForm'
import { SetFields } from './SetFields'

const MAX_SETS = 20

type Props = {
  workoutId: number
  exercises: Exercise[] // only the ones that can be logged, so no archived ones
  lastSet: SetEntry | undefined
}

export function SetForm({ workoutId, exercises, lastSet }: Props) {
  const lastExercise = exercises.find((e) => e.id === lastSet?.exercise_id)

  // Coming back to a workout picks up where it left off, without copying the old note
  const [exerciseId, setExerciseId] = useState(lastExercise?.id)
  const [draft, setDraft] = useState(lastSet && lastExercise ? { ...draftFromSet(lastSet), note: '' } : emptyDraft)
  const [count, setCount] = useState(1)
  const [mistake, setMistake] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const logSets = useLogSets(workoutId)

  const exercise = exercises.find((e) => e.id === exerciseId)
  const error = mistake ?? logSets.error?.message

  function chooseExercise(id: number) {
    setExerciseId(id)
    // The last exercise's numbers mean nothing for this one
    setDraft(emptyDraft)
    setCount(1)
    setMistake(null)
    logSets.reset()
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!exercise) return
    const result = readDraft(exercise, draft)
    if ('error' in result) {
      setMistake(result.error)
      return
    }
    setMistake(null)
    // 3 x 8 @ 235 is just the same set three times in one list
    const sets = Array.from({ length: count }, () => ({ exercise_id: exercise.id, ...result.values }))
    logSets.mutate(sets, {
      onSuccess: () => {
        // Keep the weight and reps for the next set, but never log 3 again by accident
        setCount(1)
        setDraft((current) => ({ ...current, note: '' }))
      },
    })
  }

  function sameAgain(set: SetEntry) {
    setMistake(null)
    logSets.mutate([{
      exercise_id: set.exercise_id, weight: set.weight, reps: set.reps, duration_seconds: set.duration_seconds, note: null,
    }])
  }

  if (creating) {
    return (
      <ExerciseForm
        onCreated={(created) => { chooseExercise(created.id); setCreating(false) }}
        onCancel={() => setCreating(false)}
      />
    )
  }

  return (
    <form className="card" onSubmit={submit} aria-label="Log sets">
      {exercises.length > 0 && (
        <label className="field">
          <span>Exercise</span>
          <select value={exerciseId ?? ''} onChange={(e) => chooseExercise(Number(e.target.value))}>
            <option value="" disabled>Pick one</option>
            {exercises.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </label>
      )}
      <button type="button" className="quiet" onClick={() => setCreating(true)}>New exercise</button>

      {exercise && (
        <>
          <SetFields exercise={exercise} draft={draft} onChange={setDraft} />
          <div className="stepper" role="group" aria-label="How many sets">
            <button type="button" aria-label="One set fewer" disabled={count === 1} onClick={() => setCount(count - 1)}>−</button>
            <output>{plural(count, 'set')}</output>
            <button type="button" aria-label="One set more" disabled={count === MAX_SETS} onClick={() => setCount(count + 1)}>+</button>
          </div>
          <button className="primary" disabled={logSets.isPending}>
            {logSets.isPending ? 'Logging...' : `Log ${plural(count, 'set')}`}
          </button>
        </>
      )}

      {lastSet && lastExercise && (
        <button type="button" disabled={logSets.isPending} onClick={() => sameAgain(lastSet)}>
          + Same again
          <span className="soft small block">{lastExercise.name}, {formatSet(lastExercise, lastSet)}</span>
        </button>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  )
}
