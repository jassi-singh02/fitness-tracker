import { useState } from 'react'
import type { FormEvent } from 'react'
import { useCreateExercise, useExercises } from '../queries'
import { similarNames } from '../similarNames'
import { MuscleGroup } from '../types'
import type { Exercise } from '../types'
import { Choices } from './Choices'

const MUSCLES = Object.values(MuscleGroup)

type Props = {
  onCreated: (exercise: Exercise) => void
  onCancel: () => void
}

export function ExerciseForm({ onCreated, onCancel }: Props) {
  const [name, setName] = useState('')
  const [primary, setPrimary] = useState<MuscleGroup | ''>('')
  const [secondaries, setSecondaries] = useState<MuscleGroup[]>([])
  const [loadType, setLoadType] = useState<Exercise['load_type']>('external')
  const [measuredBy, setMeasuredBy] = useState<Exercise['measured_by']>('reps')

  const exercises = useExercises()
  const createExercise = useCreateExercise()
  const similar = similarNames(name, exercises.data ?? [])

  function choosePrimary(muscle: MuscleGroup) {
    setPrimary(muscle)
    // A muscle can't be both, the API refuses it
    setSecondaries(secondaries.filter((m) => m !== muscle))
  }

  function toggleSecondary(muscle: MuscleGroup) {
    setSecondaries(secondaries.includes(muscle) ? secondaries.filter((m) => m !== muscle) : [...secondaries, muscle])
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (primary === '') return // the select is required, so the browser asks for it first
    createExercise.mutate(
      { name, muscle_group: primary, secondary_muscle_groups: secondaries, load_type: loadType, measured_by: measuredBy },
      { onSuccess: onCreated },
    )
  }

  return (
    <form className="card" onSubmit={submit} aria-label="New exercise">
      <h2>New exercise</h2>

      <label className="field">
        <span>Name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} required autoComplete="off" autoCapitalize="words" />
      </label>
      {similar.length > 0 && (
        <p className="hint">
          You already have {similar.map((e) => (e.archived_at ? `${e.name} (archived)` : e.name)).join(', ')}. Is it the same exercise?
        </p>
      )}

      <label className="field">
        <span>Main muscle</span>
        <select value={primary} onChange={(e) => choosePrimary(e.target.value as MuscleGroup)} required>
          <option value="" disabled>Pick one</option>
          {MUSCLES.map((muscle) => <option key={muscle}>{muscle}</option>)}
        </select>
      </label>

      <details>
        <summary>Other muscles{secondaries.length > 0 ? ` (${secondaries.length})` : ''}</summary>
        <div className="chips">
          {MUSCLES.filter((muscle) => muscle !== primary).map((muscle) => (
            <label key={muscle}>
              <input type="checkbox" checked={secondaries.includes(muscle)} onChange={() => toggleSecondary(muscle)} />
              {muscle}
            </label>
          ))}
        </div>
      </details>

      <Choices
        legend="What are you lifting? This can't be changed later."
        value={loadType}
        onChange={setLoadType}
        options={[{ value: 'external', label: 'A weight' }, { value: 'bodyweight', label: 'My bodyweight' }]}
      />
      <Choices
        legend="Counted in"
        value={measuredBy}
        onChange={setMeasuredBy}
        options={[{ value: 'reps', label: 'Reps' }, { value: 'time', label: 'Seconds' }]}
      />

      {createExercise.isError && <p className="error" role="alert">{createExercise.error.message}</p>}
      <div className="row">
        <button type="button" onClick={onCancel}>Cancel</button>
        <button className="primary" disabled={createExercise.isPending}>
          {createExercise.isPending ? 'Saving...' : 'Save exercise'}
        </button>
      </div>
    </form>
  )
}
