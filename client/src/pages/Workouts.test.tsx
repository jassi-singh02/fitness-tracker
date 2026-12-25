import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { today } from '../format'
import { bench, fakeApi, makeSet, makeWorkout, oldPress, openApp, plank, pullup, reply } from '../test/helpers'
import type { NewSet, SetEntry } from '../types'

// A tiny stand-in for the API that remembers sets, so tests can check what shows up after logging
function fakeGym(sets: SetEntry[] = [], extra: Record<string, unknown> = {}) {
  let nextId = 100
  return fakeApi({
    'GET /exercises': [bench, oldPress, plank, pullup],
    'GET /workouts/12': () => makeWorkout({ sets: [...sets], label: sets.length > 0 ? 'Chest' : null }),
    'POST /workouts/12/sets': (body: NewSet[]) => {
      const saved = body.map((set) => makeSet({ ...set, id: nextId++ }))
      sets.push(...saved)
      return saved
    },
    ...extra,
  })
}

const posted = (calls: ReturnType<typeof fakeApi>) => calls.filter((c) => c.route === 'POST /workouts/12/sets').map((c) => c.body)
const rows = (exercise: string) =>
  within(screen.getByRole('region', { name: exercise })).getAllByRole('listitem').map((row) => row.textContent)

describe('the workout list', () => {
  it('titles each workout with its label, or its date when there is no label', async () => {
    fakeApi({
      'GET /workouts': [
        makeWorkout({ id: 13, performed_on: '2026-12-08' }),
        makeWorkout({ label: 'Chest & Triceps', muscle_groups: [{ name: 'Chest', sets: 3 }, { name: 'Triceps', sets: 2 }] }),
      ],
    })
    openApp('/workouts')
    const [newer, older] = await screen.findAllByRole('listitem')
    expect(newer).toHaveTextContent('Tue, Dec 8, 2026No sets yet')
    expect(older).toHaveTextContent('Chest & TricepsTue, Dec 1, 2026, 5 sets')
  })

  it('starts a workout for today and opens it', async () => {
    const calls = fakeGym([], { 'GET /workouts': [], 'POST /workouts': makeWorkout({}) })
    const user = openApp('/')
    await user.click(await screen.findByRole('button', { name: 'Start workout' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Tue, Dec 1, 2026' })).toBeInTheDocument()
    expect(calls.find((c) => c.route === 'POST /workouts')?.body).toEqual({ performed_on: today() })
    expect(screen.getByRole('link', { name: 'Workouts' })).toHaveClass('active')
  })
})

describe('logging sets', () => {
  it('logs 3 x 8 @ 235 as one request, and the label fills in', async () => {
    const calls = fakeGym()
    const user = openApp('/workouts/12')
    await user.selectOptions(await screen.findByLabelText('Exercise'), 'Bench Press')
    await user.type(screen.getByLabelText('Weight (lb)'), '235')
    await user.type(screen.getByLabelText('Reps'), '8')
    await user.click(screen.getByRole('button', { name: 'One set more' }))
    await user.click(screen.getByRole('button', { name: 'One set more' }))
    await user.click(screen.getByRole('button', { name: 'Log 3 sets' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Chest' })).toBeInTheDocument()
    expect(rows('Bench Press')).toEqual(['1235 lb × 8', '2235 lb × 8', '3235 lb × 8'])
    const set = { exercise_id: bench.id, weight: 235, reps: 8, duration_seconds: null, note: null }
    expect(posted(calls)).toEqual([[set, set, set]])

    // Ready for the next set: same numbers, but back to one at a time
    expect(await screen.findByRole('button', { name: 'Log 1 set' })).toBeEnabled()
    expect(screen.getByLabelText('Weight (lb)')).toHaveValue('235')
  })

  it('"same again" repeats the last set without its note', async () => {
    const calls = fakeGym([makeSet({ id: 1 }), makeSet({ id: 2, exercise_id: pullup.id, weight: -18, reps: 8, note: 'band slipped' })])
    const user = openApp('/workouts/12')
    await user.click(await screen.findByRole('button', { name: /Same again.*Pull-up, 18 lb assist × 8/ }))
    await screen.findByText('2', { selector: '.set-number' })
    expect(posted(calls)).toEqual([[{ exercise_id: pullup.id, weight: -18, reps: 8, duration_seconds: null, note: null }]])
    expect(rows('Pull-up')).toHaveLength(2)
  })

  it('saves an assist as a negative weight', async () => {
    const calls = fakeGym()
    const user = openApp('/workouts/12')
    await user.selectOptions(await screen.findByLabelText('Exercise'), 'Pull-up')
    await user.click(screen.getByLabelText('− Assist'))
    await user.type(screen.getByLabelText('Weight (lb)'), '18')
    await user.type(screen.getByLabelText('Reps'), '8')
    await user.click(screen.getByRole('button', { name: 'Log 1 set' }))
    expect(await screen.findByText('18 lb assist × 8', { selector: '.set-value' })).toBeInTheDocument()
    expect(posted(calls)[0]).toEqual([{ exercise_id: pullup.id, weight: -18, reps: 8, duration_seconds: null, note: null }])
  })

  it('only offers + Added / − Assist for bodyweight, and asks for seconds when timed', async () => {
    fakeGym()
    const user = openApp('/workouts/12')
    const picker = await screen.findByLabelText('Exercise')
    await user.selectOptions(picker, 'Bench Press')
    expect(screen.queryByLabelText('+ Added')).not.toBeInTheDocument()
    await user.selectOptions(picker, 'Plank')
    expect(screen.getByLabelText('+ Added')).toBeChecked()
    expect(screen.getByLabelText('Seconds')).toBeInTheDocument()
    expect(screen.queryByLabelText('Reps')).not.toBeInTheDocument()
  })

  it('catches a mistake before sending anything', async () => {
    const calls = fakeGym()
    const user = openApp('/workouts/12')
    await user.selectOptions(await screen.findByLabelText('Exercise'), 'Bench Press')
    await user.type(screen.getByLabelText('Reps'), '8')
    await user.click(screen.getByRole('button', { name: 'Log 1 set' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Enter the weight')
    expect(posted(calls)).toEqual([])
  })

  it('keeps what was typed when the API refuses it', async () => {
    fakeGym([], { 'POST /workouts/12/sets': reply(422, { detail: 'Set 1: Exercise is archived' }) })
    const user = openApp('/workouts/12')
    await user.selectOptions(await screen.findByLabelText('Exercise'), 'Bench Press')
    await user.type(screen.getByLabelText('Weight (lb)'), '165')
    await user.type(screen.getByLabelText('Reps'), '6{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent('Set 1: Exercise is archived')
    expect(screen.getByLabelText('Weight (lb)')).toHaveValue('165')
  })

  it('leaves archived exercises out of the picker but still shows their old sets', async () => {
    fakeGym([makeSet({ exercise_id: oldPress.id })])
    openApp('/workouts/12')
    expect(await screen.findByRole('heading', { name: 'Old Press' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Old Press' })).not.toBeInTheDocument()
    // The API refuses new sets for it, so there's nothing to repeat
    expect(screen.queryByRole('button', { name: /Same again/ })).not.toBeInTheDocument()
  })

  it('can create an exercise without leaving the workout', async () => {
    const list = [bench]
    fakeGym([], { 'GET /exercises': () => list, 'POST /exercises': () => { list.push(plank); return plank } })
    const user = openApp('/workouts/12')
    await user.click(await screen.findByRole('button', { name: 'New exercise' }))
    await user.type(screen.getByLabelText('Name'), 'Plank')
    await user.selectOptions(screen.getByLabelText('Main muscle'), 'Abs')
    await user.click(screen.getByRole('button', { name: 'Save exercise' }))
    // Already picked, ready to log
    expect(await screen.findByLabelText('Exercise')).toHaveDisplayValue('Plank')
    expect(screen.getByLabelText('Seconds')).toBeInTheDocument()
  })
})

describe('fixing mistakes', () => {
  it('numbers sets per exercise, in the order they were done', async () => {
    fakeGym([makeSet({ id: 1 }), makeSet({ id: 2, exercise_id: pullup.id, weight: 0 }), makeSet({ id: 3, reps: 5 })])
    openApp('/workouts/12')
    await screen.findByRole('heading', { name: 'Pull-up' })
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Bench Press', 'Pull-up'])
    expect(rows('Bench Press')).toEqual(['1165 lb × 6', '2165 lb × 5'])
  })

  it('edits a set', async () => {
    const sets = [makeSet({ id: 7, note: 'mag grip' })]
    const calls = fakeGym(sets, { 'PATCH /sets/7': (body: object) => (sets[0] = { ...sets[0], ...body }) })
    const user = openApp('/workouts/12')
    await user.click(await screen.findByRole('button', { name: /^1\s*165 lb × 6/ }))
    const form = within(screen.getByRole('form', { name: 'Edit set' }))
    await user.clear(form.getByLabelText('Reps'))
    await user.type(form.getByLabelText('Reps'), '8')
    await user.click(form.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('165 lb × 8', { selector: '.set-value' })).toBeInTheDocument()
    expect(screen.queryByRole('form', { name: 'Edit set' })).not.toBeInTheDocument()
    expect(calls.find((c) => c.route === 'PATCH /sets/7')?.body)
      .toEqual({ weight: 165, reps: 8, duration_seconds: null, note: 'mag grip' })
  })

  it('deletes a set, and the label follows', async () => {
    const sets = [makeSet({ id: 7 })]
    fakeGym(sets, { 'DELETE /sets/7': () => sets.pop() })
    const user = openApp('/workouts/12')
    await screen.findByRole('heading', { level: 1, name: 'Chest' })
    await user.click(screen.getByRole('button', { name: /^1\s*165 lb × 6/ }))
    await user.click(screen.getByRole('button', { name: 'Delete set' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Tue, Dec 1, 2026' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Bench Press' })).not.toBeInTheDocument()
  })

  it('asks before deleting a workout, then goes back to the list', async () => {
    const calls = fakeGym([makeSet({}), makeSet({ id: 2 })], { 'GET /workouts': [], 'DELETE /workouts/12': makeWorkout({}) })
    const user = openApp('/workouts/12')
    await user.click(await screen.findByRole('button', { name: 'Delete workout' }))
    expect(screen.getByText(/Delete this workout and its 2 sets\?/)).toBeInTheDocument()
    expect(calls.some((c) => c.route === 'DELETE /workouts/12')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('No workouts yet')).toBeInTheDocument()
  })

  it('explains when the workout does not exist', async () => {
    fakeApi({ 'GET /exercises': [], 'GET /workouts/99': reply(404, { detail: 'Invalid ID, workout not found' }) })
    openApp('/workouts/99')
    expect(await screen.findByRole('alert')).toHaveTextContent('workout not found')
    expect(screen.getByRole('link', { name: 'Back to workouts' })).toBeInTheDocument()
  })
})
