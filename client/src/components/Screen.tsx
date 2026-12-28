import type { ReactNode } from 'react'
import { TabBar } from './TabBar'

type Props = {
  header: ReactNode
  children?: ReactNode
  bottom?: ReactNode    // stays under your thumb while the rest scrolls
  tabs?: boolean
  stripes?: boolean     // only on Workouts and Login
}

// The frame of every screen: one column, the header on top and the button at the bottom
export function Screen({ header, children, bottom, tabs = false, stripes = false }: Props) {
  return (
    <div className={stripes ? 'screen striped' : 'screen'}>
      {stripes && <img className="stripes" src="/supergraphic-corner.svg" alt="" />}
      <main>
        {header}
        {children}
      </main>
      {(bottom || tabs) && (
        <div className="bottom">
          {bottom && <div className={tabs ? 'bottom-controls above-tabs' : 'bottom-controls'}>{bottom}</div>}
          {tabs && <TabBar />}
        </div>
      )}
    </div>
  )
}
