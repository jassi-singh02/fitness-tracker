import type { ComponentProps } from 'react'
import { Link } from 'react-router'
import type { LinkProps } from 'react-router'

// main: the one orange button on a screen. pale: everything else with a shape.
// plain: just text. orange-text: text that stands out, like "Add set".
type Look = { look?: 'main' | 'pale' | 'plain' | 'orange-text'; large?: boolean; danger?: boolean }

const classes = ({ look = 'pale', large, danger }: Look) =>
  `button ${look}${large ? ' large' : ''}${danger ? ' danger' : ''}`

// type is "button" unless it says "submit", so a button in a form never sends it by accident
export function Button({ look, large, danger, type = 'button', ...props }: Look & ComponentProps<'button'>) {
  return <button type={type} className={classes({ look, large, danger })} {...props} />
}

export function ButtonLink({ look, large, danger, ...props }: Look & LinkProps) {
  return <Link className={classes({ look, large, danger })} {...props} />
}
