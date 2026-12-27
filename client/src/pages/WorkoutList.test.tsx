import { fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bench, fakeApi, makeSet, makeWorkout, oldPress, openApp, plank, pullup, reply } from '../test/helpers'

// Only the date is fake, so everything that waits still works
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 26, 12))
})
afterEach(() => vi.useRealTimers())

const chestDay = { muscle_groups: [{ name: 'Chest', sets: 7 }, { name: 'Triceps', sets: 3 }], exercises: ['Bench Press', 'Dips'] }
const rows = () => screen.getAllByRole('listitem').map((row) => row.textContent)

describe('the workouts screen', () => {
  it('shows the day, name and exercises, with a heading for each other month', async () => {
    fakeApi({
      'GET /workouts': [
        makeWorkout({ id: 14, performed_on: '2026-12-26', ...chestDay }),
        makeWorkout({ id: 13, performed_on: '2026-12-20', ...chestDay }),
        makeWorkout({ id: 12, performed_on: '2026-11-30' }),
        makeWorkout({ id: 11, performed_on: '2025-12-24', ...chestDay }),
      ],
    })
    openApp('/workouts')
    expect(await screen.findByRole('link', { name: 'Continue workout' })).toHaveAttribute('href', '#/workouts/14')
    expect(rows()).toEqual([
      '26SatChest & TricepsIn progress, 10 sets',
      '20SunChest & TricepsBench Press, Dips',
      '30MonNew workoutNo sets',
      '24WedChest & TricepsBench Press, Dips',
    ])
    expect(screen.getByText('December')).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['November', 'December 2025'])
  })

  it("starts today's workout and opens it", async () => {
    const calls = fakeApi({
      'GET /workouts': [], 'GET /exercises': [], 'POST /workouts': makeWorkout({ performed_on: '2026-12-26' }),
      'GET /workouts/12': makeWorkout({ performed_on: '2026-12-26' }),
    })
    const user = openApp('/')
    expect(await screen.findByText('Start your first workout and it will show up here.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Workouts' })).toHaveAttribute('aria-current', 'page')
    await user.click(screen.getByRole('button', { name: 'Start workout' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'New workout' })).toBeInTheDocument()
    expect(calls.find((c) => c.route === 'POST /workouts')?.body).toEqual({ performed_on: '2026-12-26' })
  })

  it('starts a workout on another date, open for editing', async () => {
    const old = makeWorkout({ performed_on: '2026-12-19' })
    const calls = fakeApi({ 'GET /workouts': [], 'GET /exercises': [], 'POST /workouts': old, 'GET /workouts/12': old })
    const user = openApp('/workouts')
    await user.click(await screen.findByRole('link', { name: 'Another date' }))
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '' } })
    await user.click(screen.getByRole('button', { name: 'Start workout' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Pick a date.')

    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-12-19' } })
    await user.click(screen.getByRole('button', { name: 'Start workout' }))
    expect(await screen.findByText('Sat 19 Dec, 0 sets')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Add exercise' })).toBeInTheDocument()
    expect(calls.find((c) => c.route === 'POST /workouts')?.body).toEqual({ performed_on: '2026-12-19' })
  })

  it("says what went wrong, and doesn't offer to start a second workout blindly", async () => {
    fakeApi({ 'GET /workouts': reply(500, { detail: 'Internal Server Error' }) })
    openApp('/workouts')
    expect(await screen.findByRole('alert')).toHaveTextContent('The server had a problem. Try again in a minute.')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Start workout' })).not.toBeInTheDocument()
  })

  it('says so when the API is not running', async () => {
    vi.stubGlobal('fetch', async () => { throw new TypeError('Failed to fetch') })
    openApp('/workouts')
    // It tries twice before giving up, so this takes about a second
    expect(await screen.findByRole('alert', {}, { timeout: 4000 })).toHaveTextContent("Can't reach the server")
  })
})

describe('adding an exercise', () => {
  const lastBench = [makeSet({ weight: 185, reps: 8 }), makeSet({ id: 2, weight: 225, reps: 6 }), makeSet({ id: 3, weight: 225, reps: 5 })]

  it('lists what is not in the workout yet, most recent first, with what was done last time', async () => {
    fakeApi({
      'GET /exercises': [
        { ...bench, last_performed_on: '2026-12-20', last_sets: lastBench }, oldPress, plank,
        { ...pullup, last_performed_on: '2026-12-22', last_sets: [makeSet({ weight: 0, reps: 8 })] },
        { ...bench, id: 9, name: 'Dips' },
      ],
      'GET /workouts': [],
      'GET /exercises/2/sets': [],
      'GET /workouts/12': makeWorkout({ performed_on: '2026-12-26', sets: [makeSet({ exercise_id: 9 })] }),
    })
    const user = openApp('/workouts/12/add')
    await screen.findByText('Bench Press')
    expect(rows()).toEqual(['Pull-upBodyweight × 8', 'Bench Press185 × 8; 225 × 6, 5', 'PlankFirst time'])
    await user.click(screen.getByRole('link', { name: /Pull-up/ }))
    expect(await screen.findByRole('button', { name: 'Log set 1' })).toBeInTheDocument()
    expect(window.location.hash).toBe('#/workouts/12/exercises/2')
  })

  it('says so when every exercise is in the workout', async () => {
    fakeApi({ 'GET /exercises': [bench], 'GET /workouts/12': makeWorkout({ sets: [makeSet({})] }) })
    openApp('/workouts/12/add')
    expect(await screen.findByText('Every exercise is already in this workout.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'New exercise' })).toBeInTheDocument()
  })
})
