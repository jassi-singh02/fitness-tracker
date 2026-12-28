import type { Exercise } from './types'

// Finds exercises that might be the same movement under another name, like "bench" and "Bench Press".
// Only a hint: the API is what refuses an exact match.
export function similarNames(name: string, exercises: Exercise[]): Exercise[] {
  const typed = name.trim().toLowerCase()
  if (typed.length < 3) return []
  return exercises.filter((exercise) => {
    const existing = exercise.name.toLowerCase()
    return existing.includes(typed) || typed.includes(existing)
  })
}
