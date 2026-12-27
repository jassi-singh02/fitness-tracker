import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { today } from '../format'
import { bench, fakeApi, makeSet, makeWorkout, oldPress, openApp, plank, pullup, reply } from '../test/helpers'
import type { NewSet, SetEntry } from '../types'

// A tiny stand-in for the API that remembers sets, so tests can check what shows up after logging
function fakeGym(sets: SetEntry[] = [], extra: Record<string, unknown> = {}) {
  let nextId = 100
  const before = makeWorkout({ id: 5, performed_on: '2025-12-20' })
  return fakeApi({
    'GET /exercises': [bench, oldPress, plank, pullup],
    'GET /workouts': [makeWorkout({ performed_on: today() }), before],
    'GET /workouts/12': () => makeWorkout({ performed_on: today(), sets: [...sets], muscle_groups: [{ name: 'Chest', sets: 1 }] }),
    'GET /exercises/1/sets': () => [
      ...sets.filter((set) => set.exercise_id === 1).toReversed(),
      makeSet({ id: 52, workout_id: 5, weight: 60, reps: 9 }), makeSet({ id: 51, workout_id: 5, weight: 60, reps: 10 }),
    ],
    'GET /exercises/2/sets': [],
    'GET /exercises/3/sets': [],
    'POST /workouts/12/sets': (body: NewSet[]) => {
      const saved = body.map((set) => makeSet({ ...set, id: nextId++ }))
      sets.push(...saved)
      return saved
    },
    ...extra,
  })
}

const posted = (calls: ReturnType<typeof fakeApi>) => calls.filter((c) => c.route === 'POST /workouts/12/sets').map((c) => c.body)
const weight = () => screen.getByLabelText('Weight, lb')
const reps = () => screen.getByLabelText('Reps, reps')
const circles = () => screen.queryAllByRole('link', { name: /^Set/ }).map((c) => c.getAttribute('aria-label'))

describe('logging a set', () => {
  it('starts from the first set of last time when there are none today', async () => {
    const calls = fakeGym()
    const user = openApp('/workouts/12/exercises/1')
    expect(await screen.findByText('Last time, Sat 20 Dec 2025')).toBeInTheDocument()
    expect(screen.getByText('60 × 10, 9')).toBeInTheDocument()
    expect(screen.getByText('No sets yet today')).toBeInTheDocument()
    expect(weight()).toHaveValue('60')
    expect(reps()).toHaveValue('10')

    await user.click(screen.getByRole('button', { name: 'Log set 1' }))
    expect(await screen.findByRole('button', { name: 'Log set 2' })).toBeEnabled()
    expect(posted(calls)).toEqual([[{ exercise_id: 1, weight: 60, reps: 10, duration_seconds: null, note: null }]])
    expect(circles()).toEqual(['Set 1, 60 pounds, 10 reps'])
  })

  it('takes two taps from the workout to repeat the last set, without its note', async () => {
    const calls = fakeGym([makeSet({ id: 1, weight: 155, reps: 8 }), makeSet({ id: 2, weight: 170, reps: 6, note: 'mag grip' })])
    const user = openApp('/workouts/12')
    await user.click(await screen.findByRole('link', { name: 'Add set of Bench Press' }))
    await user.click(await screen.findByRole('button', { name: 'Log set 3' }))
    await screen.findByRole('button', { name: 'Log set 4' })
    expect(posted(calls)).toEqual([[{ exercise_id: 1, weight: 170, reps: 6, duration_seconds: null, note: null }]])
  })

  it('steps weight by 5 and reps by 1, and any weight can be typed', async () => {
    const calls = fakeGym([makeSet({ weight: 170, reps: 6 })])
    const user = openApp('/workouts/12/exercises/1')
    await user.click(await screen.findByRole('button', { name: 'More weight' }))
    expect(weight()).toHaveValue('175')
    await user.click(screen.getByRole('button', { name: 'One rep fewer' }))
    expect(reps()).toHaveValue('5')
    await user.clear(weight())
    await user.type(weight(), '62.5{Enter}')
    await screen.findByRole('button', { name: 'Log set 3' })
    expect(posted(calls)[0]).toMatchObject([{ weight: 62.5, reps: 5 }])
  })

  it('offers Undo only after logging, and only for sets from this visit', async () => {
    const sets = [makeSet({ id: 1 })]
    fakeGym(sets, { 'DELETE /sets/100': () => sets.pop() })
    const user = openApp('/workouts/12/exercises/1')
    await user.click(await screen.findByRole('button', { name: 'Log set 2' }))
    await user.click(await screen.findByRole('button', { name: 'Undo' }))
    expect(await screen.findByRole('button', { name: 'Log set 2' })).toBeEnabled()
    expect(circles()).toHaveLength(1)
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()
  })

  it('logs once on a double tap', async () => {
    const calls = fakeGym([makeSet({})])
    const user = openApp('/workouts/12/exercises/1')
    await user.dblClick(await screen.findByRole('button', { name: 'Log set 2' }))
    await screen.findByRole('button', { name: 'Log set 3' })
    expect(posted(calls)).toHaveLength(1)
  })

  it('keeps the numbers and says what went wrong when saving fails', async () => {
    fakeGym([makeSet({})], { 'POST /workouts/12/sets': reply(500, { detail: 'Internal Server Error' }) })
    const user = openApp('/workouts/12/exercises/1')
    await user.click(await screen.findByRole('button', { name: 'More weight' }))
    await user.click(screen.getByRole('button', { name: 'Log set 2' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('The server had a problem. Try again in a minute.')
    expect(weight()).toHaveValue('170')
    expect(screen.getByRole('button', { name: 'Log set 2' })).toBeEnabled()
  })

  it('catches a mistake before sending anything', async () => {
    const calls = fakeGym([makeSet({})])
    const user = openApp('/workouts/12/exercises/1')
    await user.clear(await screen.findByLabelText('Weight, lb'))
    await user.click(screen.getByRole('button', { name: 'Log set 2' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Enter the weight')
    expect(posted(calls)).toEqual([])
  })

  it('saves a note with the set, then starts the next one without it', async () => {
    const calls = fakeGym([makeSet({})])
    const user = openApp('/workouts/12/exercises/1')
    await user.click(await screen.findByRole('button', { name: 'Add note' }))
    await user.type(screen.getByLabelText('Note'), 'paused')
    await user.click(screen.getByRole('button', { name: 'Log set 2' }))
    expect(await screen.findByText('Set 2: paused')).toBeInTheDocument()
    expect(posted(calls)[0]).toMatchObject([{ note: 'paused' }])
    expect(screen.queryByLabelText('Note')).not.toBeInTheDocument()
  })

  it('still logs when last time cannot load', async () => {
    fakeGym([], { 'GET /exercises/1/sets': reply(500, {}) })
    openApp('/workouts/12/exercises/1')
    expect(await screen.findByText("Couldn't load last time")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log set 1' })).toBeEnabled()
  })

  it('refuses an archived exercise', async () => {
    fakeGym([], { 'GET /exercises/4/sets': [] })
    openApp('/workouts/12/exercises/4')
    expect(await screen.findByRole('alert')).toHaveTextContent('archived')
  })
})

describe('bodyweight and timed exercises', () => {
  it('goes below zero for assistance and saves it as a negative weight', async () => {
    const calls = fakeGym([makeSet({ exercise_id: pullup.id, weight: 0, reps: 8 })])
    const user = openApp('/workouts/12/exercises/2')
    expect(await screen.findByText('First time')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Less weight' }))
    expect(screen.getByText('−', { selector: '.stepper-number' })).toBeInTheDocument()
    await user.clear(weight())
    await user.type(weight(), '18')
    await user.click(screen.getByRole('button', { name: 'Log set 2' }))
    expect(await screen.findByRole('link', { name: 'Set 2, 18 pounds of assistance, 8 reps' })).toBeInTheDocument()
    expect(posted(calls)[0]).toMatchObject([{ weight: -18, reps: 8 }])
  })

  it('counts seconds in fives when timed', async () => {
    const calls = fakeGym([makeSet({ exercise_id: plank.id, weight: 0, reps: null, duration_seconds: 60 })])
    const user = openApp('/workouts/12/exercises/3')
    await user.click(await screen.findByRole('button', { name: '5 seconds more' }))
    expect(screen.getByText('Hold')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Log set 2' }))
    await screen.findByRole('button', { name: 'Log set 3' })
    expect(posted(calls)[0]).toMatchObject([{ weight: 0, reps: null, duration_seconds: 65 }])
  })
})

describe('fixing a set', () => {
  it('opens a tapped circle filled in, saves it and goes back', async () => {
    const sets = [makeSet({ id: 7, note: 'mag grip' })]
    const calls = fakeGym(sets, { 'PATCH /sets/7': (body: object) => (sets[0] = { ...sets[0], ...body }) })
    const user = openApp('/workouts/12')
    await user.click(await screen.findByRole('link', { name: 'Set 1, 165 pounds, 6 reps' }))
    expect(reps()).toHaveValue('6')
    expect(screen.getByLabelText('Note')).toHaveValue('mag grip')
    await user.clear(reps())
    await user.type(reps(), '8')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('link', { name: 'Set 1, 165 pounds, 8 reps' })).toBeInTheDocument()
    expect(window.location.hash).toBe('#/workouts/12')
    expect(calls.find((c) => c.route === 'PATCH /sets/7')?.body)
      .toEqual({ weight: 165, reps: 8, duration_seconds: null, note: 'mag grip' })
  })

  it('asks before deleting a set, names it, then goes back to where it was tapped', async () => {
    const sets = [makeSet({ id: 7 }), makeSet({ id: 8, reps: 5 })]
    const calls = fakeGym(sets, { 'DELETE /sets/7': () => sets.shift() })
    const user = openApp('/workouts/12/exercises/1')
    await user.click(await screen.findByRole('link', { name: 'Set 1, 165 pounds, 6 reps' }))
    await user.click(screen.getByRole('button', { name: 'Delete set' }))
    expect(screen.getByText('Delete this set of 165 × 6?')).toBeInTheDocument()
    expect(calls.some((c) => c.route === 'DELETE /sets/7')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(await screen.findByRole('button', { name: 'Log set 2' })).toBeInTheDocument()
    expect(circles()).toEqual(['Set 1, 165 pounds, 5 reps'])
  })
})
