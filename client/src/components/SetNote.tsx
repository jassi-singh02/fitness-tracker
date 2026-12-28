import { useState } from 'react'
import type { SetDraft } from '../setDraft'
import { Button } from './Button'

type Props = {
  draft: SetDraft
  onChange: (draft: SetDraft) => void
  form: string   // the id of the form it belongs to, because it sits further up the screen
}

// Most sets have no note, so the field stays out of the way until you want it
export function SetNote({ draft, onChange, form }: Props) {
  const [open, setOpen] = useState(draft.note !== '')

  if (!open) return <Button look="plain" onClick={() => setOpen(true)}>Add note</Button>
  return (
    <div className="field">
      <label htmlFor="note">Note</label>
      <input
        id="note" form={form} autoComplete="off" autoFocus={draft.note === ''}
        value={draft.note} onChange={(e) => onChange({ ...draft, note: e.target.value })}
      />
    </div>
  )
}
