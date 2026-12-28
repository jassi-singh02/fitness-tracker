import { describe, expect, it } from 'vitest'
import { dayNumber, niceTicks } from './chartScale'

describe('niceTicks', () => {
  it.each([
    ['one-rep maxes', [185, 202.7], [185, 190, 195, 200, 205]],
    ['assist to added, through zero', [-18, 25], [-20, 0, 20, 40]],
    ['holds', [45, 60, 90], [40, 60, 80, 100]],
    ['one value', [198], [195, 200]],
    ['only bodyweight', [0, 0], [-0.5, 0, 0.5]],
  ])('%s', (_, values, expected) => {
    expect(niceTicks(values)).toEqual(expected)
  })

  it('always covers every value with a sensible number of lines', () => {
    for (const values of [[1, 1000], [0.5, 0.7], [-30, -10], [225, 225], [99.9, 100.1]]) {
      const ticks = niceTicks(values)
      expect(ticks[0]).toBeLessThanOrEqual(Math.min(...values))
      expect(ticks.at(-1)).toBeGreaterThanOrEqual(Math.max(...values))
      expect(ticks.length).toBeGreaterThanOrEqual(2)
      expect(ticks.length).toBeLessThanOrEqual(7)
    }
  })
})

it('can stick to whole numbers', () => {
  expect(niceTicks([8, 8], 2, 1)).toEqual([7, 8, 9])
  expect(niceTicks([8, 9], 2, 1)).toEqual([8, 9])
})

it('counts days across a daylight saving change', () => {
  expect(dayNumber('2026-11-02') - dayNumber('2026-10-31')).toBe(2)
})
