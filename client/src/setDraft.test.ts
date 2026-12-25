import { describe, expect, it } from 'vitest'
import { draftFromSet, emptyDraft, readDraft } from './setDraft'
import { bench, makeSet, plank, pullup } from './test/helpers'

const values = (weight: number, reps: number | null, duration_seconds: number | null = null) =>
  ({ values: { weight, reps, duration_seconds, note: null } })

describe('readDraft', () => {
  it.each([
    ['a normal set', bench, { weight: '165', amount: '6' }, values(165, 6)],
    ['half pounds', bench, { weight: '62.5', amount: '8' }, values(62.5, 8)],
    ['a comma as the decimal point', bench, { weight: '62,5', amount: '8' }, values(62.5, 8)],
    ['bodyweight only', pullup, { amount: '8' }, values(0, 8)],
    ['added weight', pullup, { weight: '25', amount: '5' }, values(25, 5)],
    ['assisted', pullup, { weight: '18', amount: '8', direction: 'assist' as const }, values(-18, 8)],
    ['assist with no weight', pullup, { amount: '8', direction: 'assist' as const }, values(0, 8)],
    ['a timed set', plank, { amount: '60' }, values(0, null, 60)],
  ])('reads %s', (_, exercise, typed, expected) => {
    expect(readDraft(exercise, { ...emptyDraft, ...typed })).toEqual(expected)
  })

  it.each([
    ['no reps', bench, { weight: '165' }, 'Enter the reps'],
    ['zero reps', bench, { weight: '165', amount: '0' }, 'Enter the reps'],
    ['half a rep', bench, { weight: '165', amount: '5.5' }, 'Reps must be a whole number'],
    ['no weight', bench, { amount: '6' }, 'Enter the weight'],
    ['zero weight', bench, { weight: '0', amount: '6' }, 'Enter the weight'],
    ['a typed minus sign', pullup, { weight: '-18', amount: '6' }, 'Enter the weight'],
    ['letters', bench, { weight: 'heavy', amount: '6' }, 'Enter the weight'],
    ['no seconds', plank, {}, 'Enter the seconds'],
  ])('refuses %s', (_, exercise, typed, error) => {
    expect(readDraft(exercise, { ...emptyDraft, ...typed })).toEqual({ error })
  })

  it('trims the note', () => {
    expect(readDraft(bench, { ...emptyDraft, weight: '165', amount: '6', note: ' mag grip ' }))
      .toMatchObject({ values: { note: 'mag grip' } })
  })
})

it('gives back the same set after opening and saving it unchanged', () => {
  for (const [exercise, set] of [
    [bench, makeSet({ note: 'mag grip' })],
    [pullup, makeSet({ weight: -18 })],
    [pullup, makeSet({ weight: 0 })],
    [plank, makeSet({ weight: 0, reps: null, duration_seconds: 45.5 })],
  ] as const) {
    const { weight, reps, duration_seconds, note } = set
    expect(readDraft(exercise, draftFromSet(set))).toEqual({ values: { weight, reps, duration_seconds, note } })
  }
})
