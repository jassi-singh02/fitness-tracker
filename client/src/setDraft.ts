// What's typed into the set fields, before it becomes a real set.
// Numbers stay as text while typing, so a half-typed "2." doesn't get rewritten under your thumb.
import type { Exercise, SetValues } from './types'

export type SetDraft = {
  amount: string // reps, or seconds for a timed exercise
  weight: string // never has a minus sign, direction says which way it goes
  direction: 'added' | 'assist'
  note: string
}

export const emptyDraft: SetDraft = { amount: '', weight: '', direction: 'added', note: '' }

export function draftFromSet(set: SetValues): SetDraft {
  const weight = set.weight ?? 0
  return {
    amount: String(set.reps ?? set.duration_seconds ?? ''),
    weight: String(Math.abs(weight)),
    direction: weight < 0 ? 'assist' : 'added',
    note: set.note ?? '',
  }
}

// "62.5" -> 62.5. Some phone keyboards type a comma for the decimal point. Anything else is null.
function parseNumber(text: string): number | null {
  const cleaned = text.trim().replace(',', '.')
  return /^(\d+\.?\d*|\.\d+)$/.test(cleaned) ? Number(cleaned) : null
}

// Checks the same rules as the API, so a mistake shows up without waiting for the server.
// Returns either the values to send or a message to show.
export function readDraft(exercise: Exercise, draft: SetDraft): { values: SetValues } | { error: string } {
  const timed = exercise.measured_by === 'time'
  const amount = parseNumber(draft.amount)
  if (amount === null || amount <= 0) return { error: timed ? 'Enter the seconds' : 'Enter the reps' }
  if (!timed && !Number.isInteger(amount)) return { error: 'Reps must be a whole number' }

  // An empty weight on a bodyweight exercise just means nothing was added
  const bodyweight = exercise.load_type === 'bodyweight'
  let weight = bodyweight && draft.weight.trim() === '' ? 0 : parseNumber(draft.weight)
  if (weight === null || (!bodyweight && weight === 0)) return { error: 'Enter the weight' }
  if (bodyweight && draft.direction === 'assist' && weight > 0) weight = -weight

  return {
    values: {
      weight,
      reps: timed ? null : amount,
      duration_seconds: timed ? amount : null,
      note: draft.note.trim() || null,
    },
  }
}

// Nothing typed counts as 0
function signedWeight(draft: SetDraft): number {
  const weight = parseNumber(draft.weight) ?? 0
  return draft.direction === 'assist' ? -weight : weight
}

// Adding could leave 0.1 + 0.2 = 0.30000000000000004
const round = (n: number) => Math.round(n * 100) / 100

// Steps the weight up or down. For bodyweight, going below zero turns into assistance.
export function stepWeight(draft: SetDraft, by: number): SetDraft {
  const weight = round(signedWeight(draft) + by)
  return { ...draft, weight: String(Math.abs(weight)), direction: weight < 0 ? 'assist' : 'added' }
}

export function stepAmount(draft: SetDraft, by: number): SetDraft {
  return { ...draft, amount: String(round((parseNumber(draft.amount) ?? 0) + by)) }
}

// A weight on a bar can't reach zero, but bodyweight can go as low as you like
export const canLowerWeight = (exercise: Exercise, draft: SetDraft, by: number) =>
  exercise.load_type === 'bodyweight' || signedWeight(draft) - by > 0

export const canLowerAmount = (draft: SetDraft, by: number) => (parseNumber(draft.amount) ?? 0) - by > 0

// Phone number keyboards have no minus, so typing a number keeps the sign it had. A typed + or − changes it.
export function typeWeight(exercise: Exercise, draft: SetDraft, text: string): SetDraft {
  const [, sign, weight] = /^\s*([-−+]?)(.*)$/.exec(text)!
  if (exercise.load_type !== 'bodyweight' || sign === '') return { ...draft, weight: text }
  return { ...draft, weight, direction: sign === '+' ? 'added' : 'assist' }
}

// The sign shown in front of the number. A weight on a bar and plain bodyweight have none.
export function signOf(exercise: Exercise, draft: SetDraft): string {
  if (exercise.load_type !== 'bodyweight' || signedWeight(draft) === 0) return ''
  return draft.direction === 'assist' ? '−' : '+'
}
