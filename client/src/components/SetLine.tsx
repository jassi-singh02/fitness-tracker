import type { CSSProperties } from 'react'
import { Link, useLocation } from 'react-router'
import { amountOf, spokenSet, weightText } from '../format'
import type { Exercise, SetEntry } from '../types'
import { groupByWeight } from '../workoutMath'

type Props = {
  exercise: Exercise
  sets: SetEntry[]      // one exercise in one workout, in the order they were done
  colorIndex?: number   // the exercise's place in the workout, counting from 0
  editable?: boolean    // tapping a circle opens that set
  newId?: number        // the set that was just logged, which pops in
  currentId?: number    // the set being edited, which gets a ring
}

// One exercise's sets: a line per weight with a circle per set, then any notes
export function SetLines({ exercise, sets, colorIndex = 0, editable = false, newId, currentId }: Props) {
  const number = new Map(sets.map((set, index) => [set.id, index + 1]))
  const color = (colorIndex % 5) + 1
  const style = { '--set': `var(--set-${color})`, '--on-set': `var(--on-set-${color})` } as CSSProperties
  const wide = exercise.load_type === 'bodyweight'

  return (
    <div className={wide ? 'set-lines wide' : 'set-lines'} style={style}>
      {groupByWeight(sets).map((line) => (
        <div className="set-line" key={line.weight}>
          <Weight exercise={exercise} weight={line.weight} />
          <ul className="circles">
            {line.sets.map((set) => (
              <li key={set.id}>
                <Circle
                  set={set} label={spokenSet(exercise, set, number.get(set.id)!)}
                  editable={editable} isNew={set.id === newId} isCurrent={set.id === currentId}
                />
              </li>
            ))}
            <li className="circles-unit" aria-hidden="true">{exercise.measured_by === 'time' ? 'sec' : 'reps'}</li>
          </ul>
        </div>
      ))}
      {sets.filter((set) => set.note).map((set) => (
        <p className="set-note" key={set.id}>Set {number.get(set.id)}: {set.note}</p>
      ))}
    </div>
  )
}

function Weight({ exercise, weight }: { exercise: Exercise; weight: number }) {
  const text = weightText(exercise, weight)
  // "Bodyweight" and "Hold" are words, so they have no unit
  if (exercise.load_type === 'bodyweight' && weight === 0) return <span className="set-weight word">{text}</span>
  return <span className="set-weight"><b>{text}</b> <span className="unit">lb</span></span>
}

type CircleProps = { set: SetEntry; label: string; editable: boolean; isNew: boolean; isCurrent: boolean }

function Circle({ set, label, editable, isNew, isCurrent }: CircleProps) {
  const { pathname, search } = useLocation()
  const className = isNew ? 'circle new' : 'circle'
  if (isCurrent) return <span className="circle current" role="img" aria-label={`${label}, editing`}>{amountOf(set)}</span>
  if (!editable) return <span className={className} role="img" aria-label={label}>{amountOf(set)}</span>
  return (
    // from: where to go back to afterwards
    <Link className={className} aria-label={label} to={`/workouts/${set.workout_id}/sets/${set.id}`} state={{ from: pathname + search }}>
      {amountOf(set)}
    </Link>
  )
}
