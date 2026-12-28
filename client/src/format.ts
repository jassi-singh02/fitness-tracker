import type { Exercise, SetEntry, SetValues } from './types'
import { groupByWeight } from './workoutMath'

// new Date("2026-12-25") would mean midnight in London, which is still the 24th here, so build it from parts
export function toLocalDate(date: string): Date {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year, month - 1, day)
}

// Today in this device's time zone, as "2026-12-25"
export function today(): string {
  return toDateText(new Date())
}

export function toDateText(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

// "2026-12-20" -> "20 Dec", or "20 Dec 2025" when it isn't this year
export function shortDay(date: string): string {
  const day = toLocalDate(date)
  const year = day.getFullYear() === new Date().getFullYear() ? '' : ` ${day.getFullYear()}`
  return `${day.getDate()} ${monthName(date, 'short')}${year}`
}

// "2026-12-20" -> "Sun 20 Dec"
export const fullDay = (date: string) => `${weekday(date)} ${shortDay(date)}`

// The same, but the word "Today" when it is
export const dayOrToday = (date: string) => (date === today() ? 'Today' : fullDay(date))

export const weekday = (date: string) => toLocalDate(date).toLocaleDateString('en-US', { weekday: 'short' })

export const monthName = (date: string, length: 'short' | 'long') =>
  toLocalDate(date).toLocaleDateString('en-US', { month: length })

// "December", or "December 2025" when it isn't this year
export function monthHeading(date: string): string {
  const year = date.slice(0, 4)
  return year === today().slice(0, 4) ? monthName(date, 'long') : `${monthName(date, 'long')} ${year}`
}

// How a weight reads on its own: 170 -> "170", and for bodyweight "Bodyweight", "+15", "−30" or "Hold"
export function weightText(exercise: Exercise, weight: number): string {
  if (exercise.load_type === 'external') return String(weight)
  if (weight === 0) return exercise.measured_by === 'time' ? 'Hold' : 'Bodyweight'
  return weight > 0 ? `+${weight}` : `−${-weight}`
}

export const amountOf = (set: SetValues) => set.reps ?? set.duration_seconds ?? 0

// "170 × 6", "Bodyweight × 8", "Hold × 60 sec"
export function formatSet(exercise: Exercise, set: SetValues): string {
  return `${weightText(exercise, set.weight ?? 0)} × ${amountOf(set)}${exercise.measured_by === 'time' ? ' sec' : ''}`
}

// All sets as text, one part per weight: "185 × 8; 225 × 6, 6, 5"
export function formatSets(exercise: Exercise, sets: SetEntry[]): string {
  const unit = exercise.measured_by === 'time' ? ' sec' : ''
  return groupByWeight(sets)
    .map((line) => `${weightText(exercise, line.weight)} × ${line.sets.map(amountOf).join(', ')}${unit}`)
    .join('; ')
}

// What a screen reader says for a circle: "Set 2, 170 pounds, 6 reps"
export function spokenSet(exercise: Exercise, set: SetEntry, number: number): string {
  const weight = set.weight ?? 0
  const pounds = plural(Math.abs(weight), 'pound')
  const bodyweight = weight === 0 ? 'bodyweight' : `${pounds} ${weight > 0 ? 'added' : 'of assistance'}`
  const amount = plural(amountOf(set), exercise.measured_by === 'time' ? 'second' : 'rep')
  return `Set ${number}, ${exercise.load_type === 'external' ? pounds : bodyweight}, ${amount}`
}

export function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}
