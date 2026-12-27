import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { today } from '../format'
import { bench, fakeApi, makeSet, makeWorkout, oldPress, openApp, plank, pullup, reply } from '../test/helpers'
import type { SetEntry, WorkoutDetail } from '../types'

const fakeWorkout = (sets: SetEntry[], values: Partial<WorkoutDetail> = {}, extra: Record<string, unknown> = {}) => fakeApi({
  'GET /exercises': [bench, oldPress, plank, pullup],
  'GET /workouts/12': makeWorkout({ performed_on: today(), sets, muscle_groups: sets.length ? [{ name: 'Chest', sets: sets.length }] : [], ...values }),
  'GET /workouts': [],
  ...extra,
})

const circles = (exercise: string) =>
  within(screen.getByRole('region', { name: exercise })).getAllByRole('link', { name: /^Set/ }).map((c) => c.getAttribute('aria-label'))

describe('the workout screen', () => {
  it('shows each exercise once, with a line per weight and a numbered circle per set', async () => {
    fakeWorkout([
      makeSet({ id: 1, weight: 155, reps: 8 }),
      makeSet({ id: 2, exercise_id: pullup.id, weight: 0, reps: 8 }),
      makeSet({ id: 3, weight: 170, reps: 7 }),
      makeSet({ id: 4, weight: 155, reps: 6, note: 'mag grip' }),
    ])
    openApp('/workouts/12')
    expect(await screen.findByRole('heading', { level: 1, name: 'Chest' })).toBeInTheDocument()
    expect(screen.getByText('Today, 4 sets')).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Bench Press', 'Pull-up'])
    // Set 3 sits beside set 1 because they share a weight, but keeps its own number
    expect(circles('Bench Press')).toEqual(['Set 1, 155 pounds, 8 reps', 'Set 3, 155 pounds, 6 reps', 'Set 2, 170 pounds, 7 reps'])
    expect(circles('Pull-up')).toEqual(['Set 1, bodyweight, 8 reps'])
    expect(screen.getByText('Set 3: mag grip')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Finish' })).toHaveAttribute('href', '#/workouts')
  })

  it('says what to do when there are no sets', async () => {
    fakeWorkout([])
    openApp('/workouts/12')
    expect(await screen.findByRole('heading', { level: 1, name: 'New workout' })).toBeInTheDocument()
    expect(screen.getByText('Today, 0 sets')).toBeInTheDocument()
    expect(screen.getByText('Add your first exercise and it will show up here.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Add exercise' })).toBeInTheDocument()
  })

  it('keeps a past workout quiet until you tap Edit', async () => {
    fakeWorkout([makeSet({})], { performed_on: '2025-12-01', notes: 'Felt strong' })
    const user = openApp('/workouts/12')
    expect(await screen.findByText('Mon 1 Dec 2025, 1 set')).toBeInTheDocument()
    expect(screen.getByText('Felt strong')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Add/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Finish' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Edit' }))
    expect(screen.getByRole('link', { name: 'Add set of Bench Press' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Add exercise' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete workout' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.queryByRole('link', { name: 'Add exercise' })).not.toBeInTheDocument()
  })

  it('shows old sets of an archived exercise, but offers no new ones', async () => {
    fakeWorkout([makeSet({ exercise_id: oldPress.id })])
    openApp('/workouts/12')
    expect(await screen.findByRole('heading', { name: 'Old Press' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Add set/ })).not.toBeInTheDocument()
  })

  it('asks before deleting a workout, then goes back to the list', async () => {
    const calls = fakeWorkout([makeSet({}), makeSet({ id: 2 })], {}, { 'DELETE /workouts/12': makeWorkout({}) })
    const user = openApp('/workouts/12')
    await user.click(await screen.findByRole('button', { name: 'Delete workout' }))
    expect(screen.getByText("Delete today's workout and its 2 sets? This can't be undone.")).toBeInTheDocument()
    expect(calls.some((c) => c.route === 'DELETE /workouts/12')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    await expect.poll(() => window.location.hash).toBe('#/workouts')
    expect(calls.some((c) => c.route === 'DELETE /workouts/12')).toBe(true)
  })

  it('explains when the workout does not exist', async () => {
    fakeWorkout([], {}, { 'GET /workouts/12': reply(404, { detail: 'Invalid ID, workout not found' }) })
    openApp('/workouts/12')
    expect(await screen.findByRole('alert')).toHaveTextContent("This workout doesn't exist anymore.")
    expect(screen.getByRole('link', { name: 'All workouts' })).toBeInTheDocument()
  })

  it('says what went wrong in plain words, and can try again', async () => {
    let working = false
    fakeWorkout([], {}, {
      'GET /workouts/12': () => (working ? makeWorkout({ performed_on: today() }) : reply(500, { detail: 'Internal Server Error' })),
    })
    const user = openApp('/workouts/12')
    expect(await screen.findByRole('alert')).toHaveTextContent('The server had a problem. Try again in a minute.')
    working = true
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'New workout' })).toBeInTheDocument()
  })
})
