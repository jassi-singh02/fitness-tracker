import {
  canLowerAmount, canLowerWeight, signOf, stepAmount, stepWeight, typeWeight,
} from '../setDraft'
import type { SetDraft } from '../setDraft'
import type { Exercise } from '../types'
import { Stepper } from './Stepper'

const POUNDS = 5

type Props = {
  exercise: Exercise
  draft: SetDraft
  onChange: (draft: SetDraft) => void
}

// Weight, then reps or seconds. Used both for logging a new set and for fixing an old one.
export function SetControls({ exercise, draft, onChange }: Props) {
  const timed = exercise.measured_by === 'time'
  const step = timed ? 5 : 1

  return (
    <>
      <Stepper
        label="Weight" unit="lb" decimal
        value={draft.weight} sign={signOf(exercise, draft)}
        less={{
          label: 'Less weight', disabled: !canLowerWeight(exercise, draft, POUNDS), onClick: () => onChange(stepWeight(draft, -POUNDS)),
        }}
        more={{ label: 'More weight', onClick: () => onChange(stepWeight(draft, POUNDS)) }}
        onType={(text) => onChange(typeWeight(exercise, draft, text))}
      />
      <Stepper
        label={timed ? 'Time' : 'Reps'} unit={timed ? 'sec' : 'reps'} decimal={timed}
        value={draft.amount}
        less={{
          label: timed ? '5 seconds less' : 'One rep fewer', disabled: !canLowerAmount(draft, step), onClick: () => onChange(stepAmount(draft, -step)),
        }}
        more={{ label: timed ? '5 seconds more' : 'One rep more', onClick: () => onChange(stepAmount(draft, step)) }}
        onType={(amount) => onChange({ ...draft, amount })}
      />
    </>
  )
}
