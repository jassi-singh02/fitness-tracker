import { screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bench, fakeApi, makeSet, makeWorkout, oldPress, openApp, plank, pullup, reply } from '../test/helpers'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 26, 12))
})
afterEach(() => vi.useRealTimers())

const rows = () => screen.queryAllByRole('listitem').map((row) => row.textContent)

describe('the exercises screen', () => {
  it('shows the most recent first with its group and last day, without archived ones', async () => {
    fakeApi({ 'GET /exercises': [{ ...bench, last_performed_on: '2026-12-20' }, oldPress, plank, { ...pullup, last_performed_on: '2026-12-22' }] })
    openApp('/exercises')
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument()
    await screen.findByText('Bench Press')
    expect(rows()).toEqual(['Pull-upBack, last done 22 Dec', 'Bench PressChest, last done 20 Dec', 'PlankCore, not done yet'])
  })

  it('finds by name and by muscle group', async () => {
    fakeApi({ 'GET /exercises': [bench, plank, pullup] })
    const user = openApp('/exercises')
    await screen.findByText('Bench Press')
    await user.type(screen.getByLabelText('Find an exercise'), 'pl')
    expect(rows()).toEqual(['PlankCore, not done yet'])
    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByText('No exercises match. Try another name or muscle group.')).toBeInTheDocument()
    await user.clear(screen.getByLabelText('Find an exercise'))
    expect(rows()).toEqual(['Pull-upBack, not done yet'])
  })

  it('says what to do when there are none', async () => {
    fakeApi({ 'GET /exercises': [] })
    openApp('/exercises')
    expect(await screen.findByText('Create your first exercise and it will show up here.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'New exercise' })).toBeInTheDocument()
  })
})

describe('creating an exercise', () => {
  it('sends the form and shows the new exercise', async () => {
    const saved = [bench]
    const calls = fakeApi({
      'GET /exercises': () => saved,
      'POST /exercises': (body: object) => { saved.push({ ...pullup, ...body }); return saved[1] },
    })
    const user = openApp('/exercises')
    await user.click(await screen.findByRole('link', { name: 'New exercise' }))
    await user.type(screen.getByLabelText('Name'), 'Chin-up')
    await user.selectOptions(screen.getByLabelText('Muscle group'), 'Lats')
    await user.click(screen.getByLabelText('Biceps'))
    await user.click(screen.getByLabelText('Bodyweight'))
    await user.click(screen.getByRole('button', { name: 'Save exercise' }))

    expect(await screen.findByText('Chin-up')).toBeInTheDocument()
    expect(calls.find((c) => c.route === 'POST /exercises')?.body).toEqual({
      name: 'Chin-up', muscle_group: 'Lats', secondary_muscle_groups: ['Biceps'], load_type: 'bodyweight', measured_by: 'reps',
    })
  })

  it('from inside a workout, goes straight to logging it', async () => {
    const list = [bench]
    fakeApi({
      'GET /exercises': () => list, 'POST /exercises': () => { list.push(plank); return plank },
      'GET /workouts': [], 'GET /workouts/12': makeWorkout({}), 'GET /exercises/3/sets': [],
    })
    const user = openApp('/workouts/12/add')
    await user.click(await screen.findByRole('link', { name: 'New exercise' }))
    await user.type(screen.getByLabelText('Name'), 'Plank')
    await user.selectOptions(screen.getByLabelText('Muscle group'), 'Abs')
    await user.click(screen.getByLabelText('Time'))
    await user.click(screen.getByRole('button', { name: 'Save exercise' }))
    expect(await screen.findByRole('button', { name: 'Log set 1' })).toBeInTheDocument()
    expect(screen.getByLabelText('Time, sec')).toBeInTheDocument()
  })

  it('puts each mistake under its own field', async () => {
    const calls = fakeApi({ 'GET /exercises': [] })
    const user = openApp('/exercises/new')
    await user.click(screen.getByRole('button', { name: 'Save exercise' }))
    expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('Enter a name.')
    expect(screen.getByLabelText('Muscle group')).toHaveAccessibleDescription('Pick a muscle group.')
    expect(calls.some((c) => c.route === 'POST /exercises')).toBe(false)
  })

  it('warns about a near-duplicate name but still allows it', async () => {
    fakeApi({ 'GET /exercises': [bench, oldPress] })
    const user = openApp('/exercises/new')
    await user.type(screen.getByLabelText('Name'), 'bench')
    expect(await screen.findByText(/You already have Bench Press\./)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save exercise' })).toBeEnabled()
    await user.clear(screen.getByLabelText('Name'))
    await user.type(screen.getByLabelText('Name'), 'old press')
    expect(screen.getByText(/Old Press \(archived\)/)).toBeInTheDocument()
  })

  it.each([
    ['Bench Press', 'You already have an exercise with this name.'],
    ['Old Press', 'You already have an archived exercise with this name.'],
  ])('keeps the form when %s is taken, until the name changes', async (name, message) => {
    fakeApi({ 'GET /exercises': [bench, oldPress], 'POST /exercises': reply(409, { detail: 'Already exists' }) })
    const user = openApp('/exercises')
    await screen.findByText('Bench Press')
    await user.click(screen.getByRole('link', { name: 'New exercise' }))
    await user.type(screen.getByLabelText('Name'), name)
    await user.selectOptions(screen.getByLabelText('Muscle group'), 'Chest')
    await user.click(screen.getByRole('button', { name: 'Save exercise' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(screen.getByLabelText('Name')).toHaveValue(name)
    await user.type(screen.getByLabelText('Name'), ' 2')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('never lets the main muscle also be one of the others', async () => {
    const calls = fakeApi({ 'GET /exercises': [], 'POST /exercises': bench })
    const user = openApp('/exercises/new')
    const form = within(screen.getByRole('form', { name: 'New exercise' }))
    await user.type(form.getByLabelText('Name'), 'Dip')
    await user.click(form.getByLabelText('Triceps'))
    await user.selectOptions(form.getByLabelText('Muscle group'), 'Triceps')
    expect(form.queryByLabelText('Triceps')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save exercise' }))
    await waitFor(() => expect(calls.find((c) => c.route === 'POST /exercises')?.body).toMatchObject({
      muscle_group: 'Triceps', secondary_muscle_groups: [],
    }))
  })
})

describe('editing an exercise', () => {
  it('starts filled in, locks what the API never changes, and saves the rest', async () => {
    const list = [{ ...bench, last_performed_on: '2026-12-20', last_sets: [makeSet({})] }]
    const calls = fakeApi({
      'GET /exercises': () => list, 'GET /exercises/1/sets': [], 'GET /workouts': [],
      'PATCH /exercises/1': (body: object) => (list[0] = { ...list[0], ...body }),
    })
    const user = openApp('/exercises/1')
    await user.click(await screen.findByRole('link', { name: 'Edit' }))
    expect(screen.getByLabelText('Name')).toHaveValue('Bench Press')
    expect(screen.getByLabelText('Bodyweight')).toBeDisabled()
    expect(screen.getByLabelText('Time')).toBeDisabled()
    await user.clear(screen.getByLabelText('Name'))
    await user.type(screen.getByLabelText('Name'), 'Flat Bench')
    await user.click(screen.getByRole('button', { name: 'Save exercise' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Flat Bench' })).toBeInTheDocument()
    expect(calls.find((c) => c.route === 'PATCH /exercises/1')?.body)
      .toEqual({ name: 'Flat Bench', muscle_group: 'Chest', secondary_muscle_groups: ['Triceps'], measured_by: 'reps' })
  })

  it('can still switch between reps and time before the first set', async () => {
    fakeApi({ 'GET /exercises': [bench] })
    openApp('/exercises/1/edit')
    expect(await screen.findByLabelText('Time')).toBeEnabled()
  })
})
