import type { ComponentProps } from 'react'

// The phone's own picker, with an arrow drawn on top because the built-in one is hidden
export function Select(props: ComponentProps<'select'>) {
  return (
    <span className="select">
      <select {...props} />
      <Chevron />
    </span>
  )
}

export function Chevron() {
  return <svg className="icon" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7" /></svg>
}
