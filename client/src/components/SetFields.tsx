import type { SetDraft } from '../setDraft'
import type { Exercise } from '../types'
import { Choices } from './Choices'

type Props = {
  exercise: Exercise
  draft: SetDraft
  onChange: (draft: SetDraft) => void
}

// The inputs for one set. Used both for logging a new set and for fixing an old one.
export function SetFields({ exercise, draft, onChange }: Props) {
  const bodyweight = exercise.load_type === 'bodyweight'
  const timed = exercise.measured_by === 'time'

  return (
    <>
      {bodyweight && (
        <Choices
          legend="Weight on top of your bodyweight"
          value={draft.direction}
          onChange={(direction) => onChange({ ...draft, direction })}
          options={[{ value: 'added', label: '+ Added' }, { value: 'assist', label: '− Assist' }]}
        />
      )}
      <div className="row">
        <label className="field">
          <span>Weight (lb)</span>
          <input
            className="number" inputMode="decimal" autoComplete="off" placeholder={bodyweight ? '0' : ''}
            value={draft.weight} onChange={(e) => onChange({ ...draft, weight: e.target.value })}
          />
        </label>
        <label className="field">
          <span>{timed ? 'Seconds' : 'Reps'}</span>
          <input
            className="number" inputMode={timed ? 'decimal' : 'numeric'} autoComplete="off"
            value={draft.amount} onChange={(e) => onChange({ ...draft, amount: e.target.value })}
          />
        </label>
      </div>
      <label className="field">
        <span>Note (optional)</span>
        <input value={draft.note} onChange={(e) => onChange({ ...draft, note: e.target.value })} autoComplete="off" />
      </label>
    </>
  )
}
