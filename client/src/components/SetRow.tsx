import { useState } from 'react'
import type { FormEvent } from 'react'
import { formatSet } from '../format'
import { useDeleteSet, useUpdateSet } from '../queries'
import { draftFromSet, readDraft } from '../setDraft'
import type { Exercise, SetEntry } from '../types'
import { SetFields } from './SetFields'

type Props = {
  number: number // the set's place within its exercise. The API doesn't store one.
  set: SetEntry
  exercise: Exercise
}

// One logged set. Tapping it opens the fields to fix a typo or delete it.
export function SetRow({ number, set, exercise }: Props) {
  const [editing, setEditing] = useState(false)
  return (
    <li>
      <button className="set-row" aria-expanded={editing} onClick={() => setEditing(!editing)}>
        <span className="set-number">{number}</span>
        <span className="set-value">{formatSet(exercise, set)}</span>
        {set.note && <span className="soft small set-note">{set.note}</span>}
      </button>
      {editing && <EditSet set={set} exercise={exercise} onDone={() => setEditing(false)} />}
    </li>
  )
}

// Its own component so the fields start fresh from the saved set every time it opens
function EditSet({ set, exercise, onDone }: { set: SetEntry; exercise: Exercise; onDone: () => void }) {
  const [draft, setDraft] = useState(() => draftFromSet(set))
  const [mistake, setMistake] = useState<string | null>(null)
  const updateSet = useUpdateSet(set.id)
  const deleteSet = useDeleteSet(set.id)
  const busy = updateSet.isPending || deleteSet.isPending
  const error = mistake ?? updateSet.error?.message ?? deleteSet.error?.message

  function submit(event: FormEvent) {
    event.preventDefault()
    const result = readDraft(exercise, draft)
    if ('error' in result) {
      setMistake(result.error)
      return
    }
    setMistake(null)
    updateSet.mutate(result.values, { onSuccess: onDone })
  }

  return (
    <form className="edit-set" onSubmit={submit} aria-label="Edit set">
      <SetFields exercise={exercise} draft={draft} onChange={setDraft} />
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row">
        <button type="button" className="danger" disabled={busy} onClick={() => deleteSet.mutate()}>Delete set</button>
        <button className="primary" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>
      </div>
    </form>
  )
}
