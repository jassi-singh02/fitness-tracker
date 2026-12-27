import { useState } from 'react'
import { Link } from 'react-router'
import { explain } from '../errors'
import { dayOrToday, formatSet, toDateText } from '../format'
import { useSessions } from '../queries'
import type { Exercise } from '../types'
import { bestSet, isRough, score } from '../workoutMath'
import type { Session } from '../workoutMath'
import { ProgressChart } from './ProgressChart'
import { SetLines } from './SetLine'
import { Empty, ErrorState, Loading } from './States'

// How many months back each one goes
const RANGES = { '3M': 3, '6M': 6, '1Y': 12, All: Infinity }
type Range = keyof typeof RANGES

// The best number, a line of how it changed, then every session
export function ExerciseHistory({ exercise }: { exercise: Exercise }) {
  const { sessions, error, refetch } = useSessions(exercise.id)

  if (!sessions) return error ? <ErrorState message={explain(error)} onRetry={refetch} /> : <Loading rows={4} />
  if (sessions.length === 0) return <Empty>Log a set of this in a workout and it will show up here.</Empty>

  return (
    <>
      <Progress exercise={exercise} sessions={sessions} />
      {sessions.map(({ workoutId, date, sets }) => (
        <section className="exercise" key={workoutId} aria-label={dayOrToday(date)}>
          <h2><Link className="session-link" to={`/workouts/${workoutId}`}>{dayOrToday(date)}</Link></h2>
          <SetLines exercise={exercise} sets={sets} />
        </section>
      ))}
    </>
  )
}

function Progress({ exercise, sessions }: { exercise: Exercise; sessions: Session[] }) {
  const [range, setRange] = useState<Range>('6M')
  const [picked, setPicked] = useState<number | null>(null)

  // The best set of each session, oldest first
  const all = sessions.toReversed().map(({ date, sets }) => ({ date, set: bestSet(exercise, sets) }))
  const start = monthsAgo(RANGES[range])
  const shown = all.filter(({ date }) => date >= start)

  // Until you pick a point, the number is your best ever
  const best = bestSet(exercise, all.map(({ set }) => set))
  const reading = picked !== null ? shown[picked] : all.find(({ set }) => set === best)!
  const rough = isRough(exercise, reading.set) ? ', rough estimate' : ''
  const day = dayOrToday(reading.date)

  return (
    <>
      <div className="stat" aria-live="polite">
        <b>{Math.round(score(exercise, reading.set))}</b>
        <span>{METRIC[metricOf(exercise)].unit}</span>
        <p className="soft">
          {picked === null
            ? `Best set: ${formatSet(exercise, reading.set)}, ${day === 'Today' ? 'today' : day}${rough}`
            : `${day}: ${formatSet(exercise, reading.set)}${rough}`}
        </p>
      </div>

      {shown.length >= 2
        ? (
          <ProgressChart
            label={`${METRIC[metricOf(exercise)].name} for ${exercise.name}`}
            points={shown.map(({ date, set }) => ({ date, value: score(exercise, set), rough: isRough(exercise, set) }))}
            picked={picked ?? shown.length - 1} onPick={setPicked}
          />
        )
        : (
          <p className="chart-note">
            {all.length < 2 ? 'Log this again to see a line here.' : 'Not enough sessions in this time. Pick a longer one.'}
          </p>
        )}

      {all.length >= 2 && (
        <div className="ranges" role="group" aria-label="Time shown">
          {(Object.keys(RANGES) as Range[]).map((name) => (
            <button
              className="pill" type="button" key={name} aria-pressed={name === range}
              onClick={() => { setRange(name); setPicked(null) }}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      {shown.length >= 2 && shown.some(({ set }) => isRough(exercise, set)) && (
        <p className="chart-note">White dots are rough estimates, from sets of more than 10 reps.</p>
      )}
    </>
  )
}

const METRIC = {
  max: { unit: 'lb estimated max', name: 'Estimated max' },
  reps: { unit: 'reps in one set', name: 'Most reps' },
  hold: { unit: 'sec longest hold', name: 'Longest hold' },
}

function metricOf(exercise: Exercise): keyof typeof METRIC {
  if (exercise.measured_by === 'time') return 'hold'
  return exercise.load_type === 'bodyweight' ? 'reps' : 'max'
}

// "" sorts before every date, so it means no limit
function monthsAgo(months: number): string {
  if (months === Infinity) return ''
  const now = new Date()
  return toDateText(new Date(now.getFullYear(), now.getMonth() - months, now.getDate()))
}
