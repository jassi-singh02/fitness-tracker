import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatDate, formatProgress, formatSet, today } from './format'
import { bench, makeSet, plank, pullup } from './test/helpers'

afterEach(() => vi.useRealTimers())

describe('dates', () => {
  it('shows the day that was stored, without shifting it by time zone', () => {
    expect(formatDate('2026-12-01')).toBe('Tue, Dec 1, 2026')
  })

  it('uses the local day for today, even late in the evening', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 5, 23, 30))
    expect(today()).toBe('2026-12-05')
  })
})

describe('formatSet', () => {
  it.each([
    [bench, { weight: 165, reps: 6 }, '165 lb × 6'],
    [pullup, { weight: 0, reps: 8 }, 'Bodyweight × 8'],
    [pullup, { weight: 25, reps: 5 }, '+25 lb × 5'],
    [pullup, { weight: -18, reps: 8 }, '18 lb assist × 8'],
    [plank, { weight: 0, reps: null, duration_seconds: 60 }, 'Bodyweight × 60 s'],
  ])('%#: %o', (exercise, values, expected) => {
    expect(formatSet(exercise, makeSet(values))).toBe(expected)
  })
})

it('gives each progress metric its own unit', () => {
  expect(formatProgress('estimated_1rm', 202.7)).toBe('202.7 lb')
  expect(formatProgress('added_weight', -18)).toBe('18 lb assist')
  expect(formatProgress('longest_hold', 60)).toBe('60 s')
})
