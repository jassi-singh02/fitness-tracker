import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { dayNumber, niceTicks } from '../chartScale'
import { formatDate, formatProgress, METRIC_NAMES } from '../format'
import type { ProgressMetric, ProgressPoint } from '../types'

const HEIGHT = 240
const SPACE = { top: 12, right: 14, bottom: 28, left: 44 } // room for the numbers around the plot

type Props = {
  metric: ProgressMetric
  points: ProgressPoint[] // oldest first, at least one
}

// A line with one dot per workout. Tap, drag or use the arrow keys to read a point.
// The value shows above the chart, so a thumb never covers it.
export function ProgressChart({ metric, points }: Props) {
  const [picked, setPicked] = useState<number | null>(null)
  const [box, width] = useWidth()

  // Nothing picked means the latest workout
  const index = picked !== null && picked < points.length ? picked : points.length - 1
  const current = points[index]

  const ticks = niceTicks(points.map((p) => p.value))
  const [bottom, top] = [ticks[0], ticks[ticks.length - 1]]
  const firstDay = dayNumber(points[0].performed_on)
  const days = dayNumber(points[points.length - 1].performed_on) - firstDay

  const plotWidth = width - SPACE.left - SPACE.right
  const plotHeight = HEIGHT - SPACE.top - SPACE.bottom
  const y = (value: number) => SPACE.top + plotHeight * (1 - (value - bottom) / (top - bottom))
  const x = (point: ProgressPoint) =>
    // One day has no width, so it goes in the middle
    SPACE.left + plotWidth * (days === 0 ? 0.5 : (dayNumber(point.performed_on) - firstDay) / days)

  function pickNearest(event: PointerEvent<SVGSVGElement>) {
    const pointerX = event.clientX - event.currentTarget.getBoundingClientRect().left
    const distances = points.map((point) => Math.abs(x(point) - pointerX))
    setPicked(distances.indexOf(Math.min(...distances)))
  }

  function moveWithKeys(event: KeyboardEvent) {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!move) return
    event.preventDefault()
    setPicked(Math.max(0, Math.min(points.length - 1, index + move)))
  }

  return (
    <figure className="card chart">
      <figcaption>
        <span className="soft small">{METRIC_NAMES[metric]}</span>
        <output className="chart-value">{formatProgress(metric, current.value)}</output>
        <span className="soft small">
          {formatDate(current.performed_on)}{current.high_reps ? ', rough estimate' : ''}
        </span>
      </figcaption>

      <div ref={box}>
        <svg
          width={width} height={HEIGHT} role="img" tabIndex={0}
          aria-label={`${METRIC_NAMES[metric]} over ${points.length} workouts. Use the left and right arrow keys to read each one, or see the list below.`}
          onPointerDown={pickNearest} onPointerMove={pickNearest} onKeyDown={moveWithKeys}
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line className="chart-grid" x1={SPACE.left} x2={width - SPACE.right} y1={y(tick)} y2={y(tick)} />
              <text className="chart-text" x={SPACE.left - 8} y={y(tick)} dy="0.35em" textAnchor="end">
                {metric === 'added_weight' && tick > 0 ? `+${tick}` : tick}
              </text>
            </g>
          ))}
          <line className="chart-cursor" x1={x(current)} x2={x(current)} y1={SPACE.top} y2={HEIGHT - SPACE.bottom} />

          <polyline className="chart-line" points={points.map((p) => `${x(p)},${y(p.value)}`).join(' ')} />
          {points.map((point, i) => (
            <circle
              key={point.workout_id} cx={x(point)} cy={y(point.value)} r={i === index ? 7 : 5}
              className={point.high_reps ? 'chart-dot rough' : 'chart-dot'}
            />
          ))}

          <text className="chart-text" x={x(points[0])} y={HEIGHT - 6} textAnchor={days === 0 ? 'middle' : 'start'}>
            {shortDate(points[0].performed_on)}
          </text>
          {days > 0 && (
            <text className="chart-text" x={width - SPACE.right} y={HEIGHT - 6} textAnchor="end">
              {shortDate(points[points.length - 1].performed_on)}
            </text>
          )}
        </svg>
      </div>

      {points.some((p) => p.high_reps) && (
        <p className="soft small legend">
          <svg width="14" height="14" aria-hidden="true"><circle className="chart-dot rough" cx="7" cy="7" r="5" /></svg>
          Rough estimate: the best set was more than 10 reps
        </p>
      )}
    </figure>
  )
}

// "Fri, Dec 25, 2026" -> "Dec 25, 2026"
const shortDate = (date: string) => formatDate(date).split(', ').slice(1).join(', ')

// How wide the chart can be, kept up to date when the phone rotates.
// Drawing at the real size keeps the text the same size on every screen.
function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(320)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}
