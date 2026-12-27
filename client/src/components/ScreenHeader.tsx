import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { LinkProps } from 'react-router'

type Props = {
  title?: string        // leave out while it's still loading
  subtitle?: string
  back?: { to: LinkProps['to']; label: string }
  action?: ReactNode    // top right, like Finish or Undo
  isExercise?: boolean  // Add set uses a slightly smaller title
}

export function ScreenHeader({ title, subtitle, back, action, isExercise = false }: Props) {
  return (
    <header className={back ? 'header with-back' : 'header'}>
      {back && (
        <div className="header-bar">
          {/* replace, so the phone's own back button doesn't bring this screen up again */}
          <Link className="back" to={back.to} aria-label={back.label} replace>
            <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          </Link>
          {action}
        </div>
      )}
      {title === undefined
        ? <div className="bar title-bar" />
        : <h1 className={isExercise ? 'exercise-title' : undefined} aria-live="polite">{title}</h1>}
      {subtitle && <p className="soft">{subtitle}</p>}
    </header>
  )
}
