import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { dayNumber, niceTicks } from '../chartScale'
import { monthName, shortDay, toDateText, toLocalDate } from '../format'

export type ChartPoint = { date: string; value: number; rough: boolean }

const HEIGHT = 196
const TOP = 24
const BOTTOM = 136
const LEFT = 16      // room for the round end of the line
const RIGHT = 62     // and for the numbers beside it

type Props = {
  label: string            // what the line shows, for screen readers
  points: ChartPoint[]     // oldest first, at least two
  picked: number           // which point has the circle
  onPick: (index: number) => void
}

// One thick line. Tap, drag or use the arrow keys to pick a point. The number above the chart shows its value,
// so a thumb never covers it.
export function ProgressChart({ label, points, picked, onPick }: Props) {
  const [box, width] = useWidth()

  const ticks = niceTicks(points.map((point) => point.value), 2, 1)
  const [low, high] = [ticks[0], ticks[ticks.length - 1]]
  const first = points[0].date
  const last = points[points.length - 1].date
  const days = dayNumber(last) - dayNumber(first)

  const right = width - RIGHT
  const y = (value: number) => BOTTOM - (BOTTOM - TOP) * ((value - low) / (high - low))
  // By date, not evenly. Several workouts on one single day have no width, so those do go evenly.
  const xs = points.map((point, index) =>
    LEFT + (right - LEFT) * (days === 0 ? index / (points.length - 1) : (dayNumber(point.date) - dayNumber(first)) / days))

  function pickNearest(event: PointerEvent<SVGSVGElement>) {
    const pointer = event.clientX - event.currentTarget.getBoundingClientRect().left
    const distances = xs.map((x) => Math.abs(x - pointer))
    onPick(distances.indexOf(Math.min(...distances)))
  }

  function moveWithKeys(event: KeyboardEvent) {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!move) return
    event.preventDefault()
    onPick(Math.max(0, Math.min(points.length - 1, picked + move)))
  }

  return (
    <div className="chart" ref={box}>
      <svg
        width={width} height={HEIGHT} role="img" tabIndex={0}
        aria-label={`${label} over ${points.length} sessions. Use the left and right arrow keys to read each one, or see the list below.`}
        onPointerDown={pickNearest} onPointerMove={pickNearest} onKeyDown={moveWithKeys}
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line className="chart-grid" x1={0} x2={width - 46} y1={y(tick)} y2={y(tick)} />
            <text className="chart-text" x={width - 12} y={y(tick) + 5} textAnchor="end">{tick}</text>
          </g>
        ))}
        <polyline className="chart-line" points={points.map((point, index) => `${xs[index]},${y(point.value)}`).join(' ')} />
        {points.map((point, index) => point.rough && index !== picked && (
          <circle className="chart-rough" key={index} cx={xs[index]} cy={y(point.value)} r={3} />
        ))}
        <circle className="chart-dot" cx={xs[picked]} cy={y(points[picked].value)} r={10} />

        {dateLabels(first, last).map((text, index, all) => (
          <text
            className="chart-text" key={index} y={180}
            x={LEFT + (right - LEFT) * (index / Math.max(1, all.length - 1))}
            textAnchor={index === 0 ? 'start' : 'middle'}
          >
            {text}
          </text>
        ))}
      </svg>
    </div>
  )
}

// The start, middle and end of the line: months when it's long, days when it's short
function dateLabels(first: string, last: string): string[] {
  if (first === last) return [shortDay(first)]
  const [start, end] = [toLocalDate(first).getTime(), toLocalDate(last).getTime()]
  const middle = toDateText(new Date((start + end) / 2))
  const days = dayNumber(last) - dayNumber(first)
  if (days < 62) return [shortDay(first), shortDay(last)]
  // Over a year, the same month comes up twice, so say which year
  const name = (date: string) => monthName(date, 'short') + (days > 330 ? ` ${date.slice(0, 4)}` : '')
  return [first, middle, last].map(name)
}

// How wide the chart can be, kept up to date when the phone rotates.
// Drawing at the real size keeps the text the same size on every screen.
function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(390)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}
