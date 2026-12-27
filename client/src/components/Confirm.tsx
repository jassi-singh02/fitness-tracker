import { Button } from './Button'

type Props = {
  question: string      // names the thing: "Delete this set of 170 × 6?"
  error?: string
  busy: boolean
  onDelete: () => void
  onCancel: () => void
}

// Asks before deleting. Takes the place of the buttons at the bottom of the screen.
export function Confirm({ question, error, busy, onDelete, onCancel }: Props) {
  return (
    <div className="confirm" role="group" aria-label={question}>
      <p>{question}</p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="confirm-buttons">
        <Button onClick={onCancel} disabled={busy} autoFocus>Keep it</Button>
        <Button danger onClick={onDelete} disabled={busy}>{busy ? 'Deleting' : 'Delete'}</Button>
      </div>
    </div>
  )
}
