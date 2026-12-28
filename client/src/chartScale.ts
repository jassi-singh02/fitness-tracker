// Picks round numbers for the side of the chart, like 180 / 190 / 200, that cover every value.
// The space between them is never less than minStep, because half a rep means nothing.
export function niceTicks(values: number[], target = 4, minStep = 0): number[] {
  const low = Math.min(...values)
  const high = Math.max(...values)

  // The space between ticks is always 1, 2 or 5 times a power of ten
  const rough = Math.max((high - low || Math.abs(high) * 0.1 || 1) / target, minStep)
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].map((n) => n * power).find((n) => n >= rough)!

  const ticks: number[] = []
  let first = Math.floor(low / step)
  let last = Math.ceil(high / step)
  // One value (or all the same) still needs room above and below the line
  if (first === last) {
    first -= 1
    last += 1
  }
  // Counting in whole steps avoids 0.1 + 0.2 = 0.30000000000000004
  for (let n = first; n <= last; n++) ticks.push(Number((n * step).toPrecision(12)))
  return ticks
}

// "2026-12-25" -> a day number, so the space between points matches the time between workouts
export function dayNumber(date: string): number {
  return Date.parse(date) / 86_400_000
}
