import { useState } from 'react'
import type { FormEvent } from 'react'
import { explain, hasStatus } from '../errors'
import { MAIN_GROUPS } from '../muscles'
import { similarNames } from '../similarNames'
import { MuscleGroup } from '../types'
import type { Exercise, NewExercise } from '../types'
import { Button } from './Button'
import { Choices } from './Choices'
import { Screen } from './Screen'
import { ScreenHeader } from './ScreenHeader'
import { Chevron, Select } from './Select'

type Props = {
  title: string
  back: { to: string; label: string }
  exercise?: Exercise       // the one being edited, or nothing for a new one
  exercises: Exercise[]     // to warn about names that look alike
  saving: boolean
  error: Error | null
  onSave: (values: NewExercise) => void
}

// The whole screen for making an exercise or changing one
export function ExerciseForm({ title, back, exercise, exercises, saving, error, onSave }: Props) {
  const [name, setName] = useState(exercise?.name ?? '')
  const [primary, setPrimary] = useState<MuscleGroup | ''>(exercise?.muscle_group ?? '')
  const [secondaries, setSecondaries] = useState<MuscleGroup[]>(exercise?.secondary_muscle_groups ?? [])
  const [loadType, setLoadType] = useState<Exercise['load_type']>(exercise?.load_type ?? 'external')
  const [measuredBy, setMeasuredBy] = useState<Exercise['measured_by']>(exercise?.measured_by ?? 'reps')
  const [checked, setChecked] = useState(false) // true once you've tried to save

  // The API answers 409 when the name is taken. Changing the name takes the message away.
  const [refusedName, setRefusedName] = useState<string | null>(null)
  const taken = hasStatus(error, 409) && refusedName === name
  const others = exercises.filter((e) => e.id !== exercise?.id)
  const archived = others.some((e) => e.archived_at && e.name.toLowerCase() === name.trim().toLowerCase())
  const similar = similarNames(name, others)

  const nameError = checked && name.trim() === ''
    ? 'Enter a name.'
    : taken && `You already have an ${archived ? 'archived ' : ''}exercise with this name.`
  const muscleError = checked && primary === '' && 'Pick a muscle group.'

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
    setChecked(true)
    if (saving || name.trim() === '' || primary === '') return
    setRefusedName(name)
    onSave({ name: name.trim(), muscle_group: primary, secondary_muscle_groups: secondaries, load_type: loadType, measured_by: measuredBy })
  }

  return (
    <Screen
      header={<ScreenHeader back={back} title={title} />}
      bottom={
        <>
          {error && !hasStatus(error, 409) && <p className="error" role="alert">{explain(error)}</p>}
          <Button look="main" large type="submit" form="exercise-form" disabled={saving}>{saving ? 'Saving' : 'Save exercise'}</Button>
        </>
      }
    >
      <form id="exercise-form" className="form" onSubmit={submit} aria-label={title} noValidate>
        <div className="field">
          <label htmlFor="name">Name</label>
          <input
            id="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" autoCapitalize="words"
            aria-invalid={Boolean(nameError)} aria-describedby={nameError ? 'name-error' : undefined}
          />
          {nameError && <p className="error" id="name-error" role="alert">{nameError}</p>}
          {!nameError && similar.length > 0 && (
            <p className="field-hint">
              You already have {similar.map((e) => (e.archived_at ? `${e.name} (archived)` : e.name)).join(', ')}. Is it the same exercise?
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor="muscle">Muscle group</label>
          <Select
            id="muscle" value={primary} onChange={(e) => choosePrimary(e.target.value as MuscleGroup)}
            aria-invalid={Boolean(muscleError)} aria-describedby={muscleError ? 'muscle-error' : undefined}
          >
            <option value="" disabled>Pick one</option>
            {Object.entries(MAIN_GROUPS).map(([group, muscles]) => (
              <optgroup key={group} label={group}>
                {muscles.map((muscle) => <option key={muscle}>{muscle}</option>)}
              </optgroup>
            ))}
          </Select>
          {muscleError && <p className="error" id="muscle-error" role="alert">{muscleError}</p>}
        </div>

        <details>
          <summary>Other muscles{secondaries.length > 0 ? ` (${secondaries.length})` : ''}<Chevron /></summary>
          <div className="chips">
            {Object.values(MuscleGroup).filter((muscle) => muscle !== primary).map((muscle) => (
              <label key={muscle}>
                <input type="checkbox" checked={secondaries.includes(muscle)} onChange={() => toggleSecondary(muscle)} />
                {muscle}
              </label>
            ))}
          </div>
        </details>

        <Choices
          legend="Load"
          value={loadType}
          onChange={setLoadType}
          options={[{ value: 'external', label: 'Weight' }, { value: 'bodyweight', label: 'Bodyweight' }]}
          disabled={exercise !== undefined}
          hint={exercise ? "This can't be changed." : "This can't be changed later."}
        />
        <Choices
          legend="Measured by"
          value={measuredBy}
          onChange={setMeasuredBy}
          options={[{ value: 'reps', label: 'Reps' }, { value: 'time', label: 'Time' }]}
          // Old sets would stop matching the exercise
          disabled={exercise !== undefined && exercise.last_performed_on !== null}
          hint={exercise?.last_performed_on ? "This can't be changed once you've logged a set." : undefined}
        />
      </form>
    </Screen>
  )
}
