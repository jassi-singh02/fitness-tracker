import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { LinkProps } from 'react-router'

type Props = Pick<LinkProps, 'to' | 'replace' | 'state'> & {
  title: string
  detail: string
  lead?: ReactNode      // in front of the text, like the day number
  oneLine?: boolean     // cut the detail off with "..."
}

export function ListRow({ title, detail, lead, oneLine = false, ...link }: Props) {
  return (
    <li>
      <Link className="list-row" {...link}>
        {lead}
        <span className="list-text">
          <span className="list-title">{title}</span>
          <span className={oneLine ? 'list-detail one-line' : 'list-detail'}>{detail}</span>
        </span>
      </Link>
    </li>
  )
}
