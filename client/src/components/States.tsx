import { Button } from './Button'

// Pale bars where the rows will be
export function Loading({ rows = 6 }: { rows?: number }) {
  return (
    <div className="loading" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, index) => <div className="bar" key={index} />)}
    </div>
  )
}

export function Empty({ children }: { children: string }) {
  return <p className="empty">{children}</p>
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="error-state">
      <p role="alert">{message}</p>
      {onRetry && <Button onClick={onRetry}>Try again</Button>}
    </div>
  )
}
