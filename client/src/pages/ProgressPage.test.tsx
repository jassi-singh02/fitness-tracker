import { fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bench, fakeApi, makeSet, makeWorkout, oldPress, openApp, plank, pullup, reply } from '../test/helpers'
import type { SetEntry } from '../types'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 26, 12))
})
afterEach(() => vi.useRealTimers())

const WORKOUTS = [[14, '2026-12-26'], [13, '2026-12-16'], [12, '2026-12-06'], [11, '2025-02-01']]
  .map(([id, performed_on]) => makeWorkout({ id: Number(id), performed_on: String(performed_on) }))

const fakeHistory = (sets: Partial<SetEntry>[], extra: Record<string, unknown> = {}) => fakeApi({
  'GET /exercises': [{ ...bench, last_performed_on: '2026-12-26' }, oldPress, plank, pullup],
  'GET /workouts': WORKOUTS,
  'GET /exercises/1/sets': sets.map((set, index) => makeSet({ id: 100 - index, ...set })),
  'GET /exercises/2/sets': sets.map((set, index) => makeSet({ id: 100 - index, exercise_id: 2, ...set })),
  'GET /exercises/4/sets': [],
  ...extra,
})

// Estimated maxes: 204, then 236.25 from 12 reps (rough), then 210
const BENCH = [
  { workout_id: 14, weight: 170, reps: 6 }, { workout_id: 13, weight: 168.75, reps: 12 },
  { workout_id: 12, weight: 175, reps: 6 }, { workout_id: 12, weight: 155, reps: 5 },
]
const stat = () => document.querySelector('.stat')!.textContent
const dot = () => Number(document.querySelector('.chart-dot')!.getAttribute('cx'))

describe('one exercise', () => {
  it('shows the best, the set it came from, a line, and every session newest first', async () => {
    fakeHistory(BENCH)
    openApp('/exercises/1')
    expect(await screen.findByRole('img', { name: /Estimated max for Bench Press over 3 sessions/ })).toBeInTheDocument()
    expect(stat()).toBe('236lb estimated maxBest set: 168.75 × 12, Wed 16 Dec, rough estimate')
    expect(screen.getByText('Chest, Triceps')).toBeInTheDocument()
    expect(screen.getByText(/White dots are rough estimates/)).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Today', 'Wed 16 Dec', 'Sun 6 Dec'])
    expect(screen.getByRole('link', { name: 'Sun 6 Dec' })).toHaveAttribute('href', '#/workouts/12')
  })

  it('reads each point with the arrow keys and stops at the ends', async () => {
    fakeHistory(BENCH)
    const user = openApp('/exercises/1')
    ;(await screen.findByRole('img', { name: /over 3/ })).focus()
    await user.keyboard('{ArrowLeft}{ArrowLeft}{ArrowLeft}{ArrowLeft}')
    expect(stat()).toBe('210lb estimated maxSun 6 Dec: 175 × 6')
    await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}')
    expect(stat()).toBe('204lb estimated maxToday: 170 × 6')
  })

  it('reads the nearest point when tapped, spaced by date', async () => {
    fakeHistory([{ workout_id: 14 }, { workout_id: 13 }, { workout_id: 12 }])
    openApp('/exercises/1')
    const chart = await screen.findByRole('img', { name: /over 3/ })
    const end = dot()
    fireEvent.pointerDown(chart, { clientX: 0 })
    const start = dot()
    fireEvent.pointerDown(chart, { clientX: (start + end) / 2 + 5 })
    expect(dot()).toBeCloseTo((start + end) / 2) // 10 of the 20 days in
  })

  it('shows only the chosen time', async () => {
    fakeHistory([...BENCH, { workout_id: 11, weight: 100, reps: 1 }])
    const user = openApp('/exercises/1')
    await screen.findByRole('img', { name: /over 3 sessions/ })
    await user.click(screen.getByRole('button', { name: 'All' }))
    expect(screen.getByRole('img', { name: /over 4 sessions/ })).toBeInTheDocument()
  })

  it('has no line with a single session', async () => {
    fakeHistory([{ workout_id: 14, weight: 170, reps: 1 }])
    openApp('/exercises/1')
    expect(await screen.findByText('Log this again to see a line here.')).toBeInTheDocument()
    expect(stat()).toBe('170lb estimated maxBest set: 170 × 1, today')
  })

  it('explains when the exercise does not exist, and when history cannot load', async () => {
    fakeHistory([], { 'GET /exercises/1/sets': reply(500, {}) })
    openApp('/exercises/99')
    expect(await screen.findByRole('alert')).toHaveTextContent("This exercise doesn't exist anymore.")
    window.location.hash = '/exercises/1'
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })
})

describe('the progress tab', () => {
  it('starts on the last exercise done, and charts the most reps for bodyweight', async () => {
    fakeHistory([{ workout_id: 14, weight: 25, reps: 5 }, { workout_id: 13, weight: 0, reps: 12 }])
    const user = openApp('/progress')
    const picker = await screen.findByLabelText('Exercise')
    expect(picker).toHaveDisplayValue('Bench Press')
    await user.selectOptions(picker, 'Pull-up')
    expect(window.location.hash).toBe('#/progress/2')
    expect(await screen.findByRole('img', { name: /Most reps for Pull-up/ })).toBeInTheDocument()
    expect(stat()).toBe('12reps in one setBest set: Bodyweight × 12, Wed 16 Dec')
  })

  it('keeps archived exercises, and says when there are no sets', async () => {
    fakeHistory([])
    const user = openApp('/progress')
    await user.selectOptions(await screen.findByLabelText('Exercise'), 'Old Press (archived)')
    expect(await screen.findByText('Log a set of this in a workout and it will show up here.')).toBeInTheDocument()
  })
})
