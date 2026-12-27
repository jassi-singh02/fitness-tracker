import { describe, expect, it } from 'vitest'
import { bench, makeSet, makeWorkout, plank, pullup } from './test/helpers'
import {
  bestSet, estimatedMax, findCurrent, groupByExercise, groupByWeight, isRough, sessionBefore, toSessions, workoutName,
} from './workoutMath'

describe('grouping sets', () => {
  it('puts sets at the same weight on one line, in the order each weight was first used', () => {
    const sets = [[170, 7], [155, 8], [170, 6]].map(([weight, reps], id) => makeSet({ id, weight, reps }))
    const lines = groupByWeight(sets).map((line) => [line.weight, line.sets.map((set) => set.reps)])
    expect(lines).toEqual([[170, [7, 6]], [155, [8]]])
  })

  it('keeps added, assisted and plain bodyweight apart, and counts no weight as bodyweight', () => {
    const sets = [0, 15, -30, null].map((weight, id) => makeSet({ id, weight }))
    expect(groupByWeight(sets).map((line) => [line.weight, line.sets.length])).toEqual([[0, 2], [15, 1], [-30, 1]])
  })

  it('has no lines without sets', () => expect(groupByWeight([])).toEqual([]))

  it('keeps exercises in the order they were started', () => {
    const sets = [2, 1, 2].map((exercise_id, id) => makeSet({ id, exercise_id }))
    expect(groupByExercise(sets).map(([id, own]) => [id, own.length])).toEqual([[2, 2], [1, 1]])
  })
})

describe('naming a workout', () => {
  const name = (...groups: [string, number][]) => workoutName(groups.map(([name, sets]) => ({ name, sets })))

  it.each([
    ['one group', name(['Legs', 10]), 'Legs'],
    ['two groups', name(['Chest', 7], ['Triceps', 3]), 'Chest & Triceps'],
    ['exactly 25%', name(['Chest', 3], ['Triceps', 1]), 'Chest & Triceps'],
    ['under 25%', name(['Chest', 4], ['Triceps', 1]), 'Chest'],
    ['three groups', name(['Chest', 3], ['Back', 3], ['Legs', 3]), 'Chest & Back & Legs'],
    ['no sets', name(), 'New workout'],
  ])('%s', (_, result, expected) => expect(result).toBe(expected))
})

describe('the best set', () => {
  it('estimates a max from weight and reps', () => {
    expect(estimatedMax(170, 7)).toBeCloseTo(209.67)
    expect(estimatedMax(225, 1)).toBe(225)
  })

  it('goes by estimated max for weights, reps for bodyweight and seconds for holds', () => {
    const heavy = makeSet({ id: 1, weight: 170, reps: 7 })
    expect(bestSet(bench, [makeSet({ id: 2, weight: 155, reps: 8 }), heavy, makeSet({ id: 3, weight: 170, reps: 7 })])).toBe(heavy)
    const many = makeSet({ id: 1, weight: 0, reps: 12 })
    expect(bestSet(pullup, [makeSet({ id: 2, weight: 25, reps: 5 }), many])).toBe(many)
    const long = makeSet({ id: 1, weight: 0, reps: null, duration_seconds: 60 })
    expect(bestSet(plank, [makeSet({ id: 2, weight: 10, reps: null, duration_seconds: 40 }), long])).toBe(long)
  })

  it('calls an estimate from more than 10 reps rough', () => {
    expect(isRough(bench, makeSet({ reps: 10 }))).toBe(false)
    expect(isRough(bench, makeSet({ reps: 11 }))).toBe(true)
    expect(isRough(pullup, makeSet({ reps: 20 }))).toBe(false)
  })
})

describe('sessions', () => {
  // Workout 9 was logged after 12 but happened before it
  const workouts = [
    makeWorkout({ id: 12, performed_on: '2026-12-20' }),
    makeWorkout({ id: 9, performed_on: '2026-12-13' }),
    makeWorkout({ id: 8, performed_on: '2026-12-13' }),
  ]
  const sets = [[5, 9], [4, 12], [3, 12], [1, 8]].map(([id, workout_id]) => makeSet({ id, workout_id }))
  const sessions = toSessions(sets, workouts)

  it('groups one exercise by workout, newest first, with sets in the order they were done', () => {
    expect(sessions.map((s) => [s.date, s.sets.map((set) => set.id)])).toEqual([['2026-12-20', [3, 4]], ['2026-12-13', [5]], ['2026-12-13', [1]]])
  })

  it('finds last time, also for an old workout or two on one day', () => {
    expect(sessionBefore(sessions, { id: 20, performed_on: '2026-12-26' })?.workoutId).toBe(12)
    expect(sessionBefore(sessions, workouts[0])?.workoutId).toBe(9)
    expect(sessionBefore(sessions, workouts[1])?.workoutId).toBe(8)
    expect(sessionBefore(sessions, workouts[2])).toBeUndefined()
  })
})

it("continues today's newest workout, never an older one", () => {
  const workouts = [makeWorkout({ id: 3, performed_on: '2026-12-26' }), makeWorkout({ id: 2, performed_on: '2026-12-26' })]
  expect(findCurrent(workouts, '2026-12-26')?.id).toBe(3)
  expect(findCurrent(workouts, '2026-12-27')).toBeUndefined()
})
