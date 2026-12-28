import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import App from '../App'
import { setToken } from '../auth'
import { createQueryClient } from '../queries'
import type { Exercise, SetEntry, WorkoutDetail } from '../types'

// A fake answer with a status other than 200, like reply(409, { detail: "..." })
class Reply {
  status: number
  body: unknown
  constructor(status: number, body: unknown) {
    this.status = status
    this.body = body
  }
}
export const reply = (status: number, body: unknown) => new Reply(status, body)

type Call = { route: string; body: unknown; token: string | null }

// Replaces fetch with a list of routes, like { "GET /exercises": [] }.
// A route can also be a function of the request body. Returns every call that was made.
export function fakeApi(routes: Record<string, unknown>): Call[] {
  const calls: Call[] = []
  vi.stubGlobal('fetch', async (url: string, options: RequestInit) => {
    const route = `${options.method} ${new URL(url).pathname}`
    const body = options.body ? JSON.parse(options.body as string) : undefined
    const token = new Headers(options.headers).get('Authorization')
    calls.push({ route, body, token })

    const handler = route in routes ? routes[route] : reply(500, { detail: `The test has no fake for ${route}` })
    const result = typeof handler === 'function' ? handler(body) : handler
    const answer = result instanceof Reply ? result : reply(200, result)
    return new Response(JSON.stringify(answer.body), { status: answer.status })
  })
  return calls
}

// Opens the real app at a path, with an empty cache. Logged in, unless token is null.
export function openApp(path: string, token: string | null = 'test-token') {
  setToken(token)
  window.location.hash = path
  render(
    <QueryClientProvider client={createQueryClient()}>
      <App />
    </QueryClientProvider>,
  )
  return userEvent.setup()
}

// --- Sample data ---

export const bench: Exercise = {
  id: 1, name: 'Bench Press', muscle_group: 'Chest', secondary_muscle_groups: ['Triceps'],
  load_type: 'external', measured_by: 'reps', archived_at: null, last_performed_on: null, last_sets: [],
}
export const pullup: Exercise = {
  id: 2, name: 'Pull-up', muscle_group: 'Lats', secondary_muscle_groups: [],
  load_type: 'bodyweight', measured_by: 'reps', archived_at: null, last_performed_on: null, last_sets: [],
}
export const plank: Exercise = {
  id: 3, name: 'Plank', muscle_group: 'Abs', secondary_muscle_groups: [],
  load_type: 'bodyweight', measured_by: 'time', archived_at: null, last_performed_on: null, last_sets: [],
}
export const oldPress: Exercise = {
  id: 4, name: 'Old Press', muscle_group: 'Chest', secondary_muscle_groups: [],
  load_type: 'external', measured_by: 'reps', archived_at: '2026-11-23', last_performed_on: null, last_sets: [],
}

export const makeSet = (values: Partial<SetEntry>): SetEntry => ({
  id: 1, workout_id: 12, exercise_id: bench.id, weight: 165, reps: 6, duration_seconds: null, note: null, ...values,
})

export const makeWorkout = (values: Partial<WorkoutDetail>): WorkoutDetail => ({
  id: 12, performed_on: '2026-12-01', notes: null, muscle_groups: [], label: null, exercises: [], sets: [], ...values,
})
