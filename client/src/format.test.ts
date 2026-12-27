import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dayOrToday, formatSet, formatSets, fullDay, monthHeading, shortDay, spokenSet, today } from './format'
import { bench, makeSet, plank, pullup } from './test/helpers'

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 26, 23, 30))
})
afterEach(() => vi.useRealTimers())

describe('dates', () => {
  it('shows the day that was stored, without shifting it by time zone', () => {
    expect(fullDay('2026-12-20')).toBe('Sun 20 Dec')
    expect(shortDay('2026-12-01')).toBe('1 Dec')
  })

  it('adds the year only when it is a different one', () => {
    expect(fullDay('2025-12-20')).toBe('Sat 20 Dec 2025')
    expect(monthHeading('2026-11-02')).toBe('November')
    expect(monthHeading('2025-11-02')).toBe('November 2025')
  })

  it('uses the local day for today, even late in the evening', () => {
    expect(today()).toBe('2026-12-26')
    expect(dayOrToday('2026-12-26')).toBe('Today')
    expect(dayOrToday('2026-12-25')).toBe('Fri 25 Dec')
  })
})

const hold = { reps: null, duration_seconds: 60 }

it.each([
  [bench, { weight: 165, reps: 6 }, '165 × 6', 'Set 2, 165 pounds, 6 reps'],
  [bench, { weight: 62.5, reps: 1 }, '62.5 × 1', 'Set 2, 62.5 pounds, 1 rep'],
  [pullup, { weight: 0, reps: 8 }, 'Bodyweight × 8', 'Set 2, bodyweight, 8 reps'],
  [pullup, { weight: 25, reps: 5 }, '+25 × 5', 'Set 2, 25 pounds added, 5 reps'],
  [pullup, { weight: -18, reps: 8 }, '−18 × 8', 'Set 2, 18 pounds of assistance, 8 reps'],
  [plank, { weight: 0, ...hold }, 'Hold × 60 sec', 'Set 2, bodyweight, 60 seconds'],
  [plank, { weight: 10, ...hold }, '+10 × 60 sec', 'Set 2, 10 pounds added, 60 seconds'],
])('writes and speaks a set: %#', (exercise, values, written, spoken) => {
  expect(formatSet(exercise, makeSet(values))).toBe(written)
  expect(spokenSet(exercise, makeSet(values), 2)).toBe(spoken)
})

it('writes several sets with one part per weight', () => {
  const sets = [[185, 8], [225, 6], [225, 5]].map(([weight, reps], id) => makeSet({ id, weight, reps }))
  expect(formatSets(bench, sets)).toBe('185 × 8; 225 × 6, 5')
})
