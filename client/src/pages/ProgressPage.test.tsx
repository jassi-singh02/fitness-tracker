import { fireEvent, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { bench, fakeApi, oldPress, openApp, plank, pullup } from '../test/helpers'
import type { ProgressMetric, ProgressPoint } from '../types'

const point = (workout_id: number, performed_on: string, value: number, high_reps = false): ProgressPoint =>
  ({ workout_id, performed_on, value, high_reps })

function fakeProgress(metric: ProgressMetric, points: ProgressPoint[]) {
  return fakeApi({
    'GET /exercises': [bench, oldPress, plank, pullup],
    'GET /exercises/1/progress': { exercise_id: 1, metric, points },
    'GET /exercises/2/progress': { exercise_id: 2, metric: 'added_weight', points: [] },
  })
}

const THREE = [point(10, '2026-12-01', 198), point(11, '2026-12-08', 210, true), point(12, '2026-12-15', 204.2)]
const dots = () => [...document.querySelectorAll('figure > div circle')]
const reading = () => screen.getByRole('figure').querySelector('figcaption')

describe('the progress screen', () => {
  it('draws one dot per workout and starts on the latest', async () => {
    fakeProgress('estimated_1rm', THREE)
    openApp('/progress/1')
    expect(await screen.findByRole('figure')).toBeInTheDocument()
    expect(dots()).toHaveLength(3)
    expect(reading()).toHaveTextContent('Estimated one-rep max204.2 lbTue, Dec 15, 2026')
  })

  it('marks high-rep estimates in the chart, the legend and the list', async () => {
    fakeProgress('estimated_1rm', THREE)
    openApp('/progress/1')
    await screen.findByRole('figure')
    expect(dots().map((dot) => dot.classList.contains('rough'))).toEqual([false, true, false])
    expect(screen.getByText(/the best set was more than 10 reps/)).toBeInTheDocument()
    const items = within(screen.getByRole('list', { name: 'Every workout' })).getAllByRole('listitem')
    expect(items.map((i) => i.querySelector('strong')?.textContent)).toEqual(['204.2 lb', '210 lb (rough)', '198 lb'])
  })

  it('has no legend when nothing is a rough estimate', async () => {
    fakeProgress('estimated_1rm', [THREE[0]])
    openApp('/progress/1')
    await screen.findByRole('figure')
    expect(screen.queryByText(/more than 10 reps/)).not.toBeInTheDocument()
  })

  it('spaces the dots by date, not evenly', async () => {
    fakeProgress('estimated_1rm', [point(1, '2026-12-01', 1), point(2, '2026-12-02', 2), point(3, '2026-12-11', 3)])
    openApp('/progress/1')
    await screen.findByRole('figure')
    const [first, second, third] = dots().map((dot) => Number(dot.getAttribute('cx')))
    expect((second - first) / (third - first)).toBeCloseTo(0.1)
  })

  it('reads each point with the arrow keys and stops at the ends', async () => {
    fakeProgress('estimated_1rm', THREE)
    const user = openApp('/progress/1')
    ;(await screen.findByRole('img')).focus()
    await user.keyboard('{ArrowLeft}')
    expect(reading()).toHaveTextContent('210 lbTue, Dec 8, 2026, rough estimate')
    await user.keyboard('{ArrowLeft}{ArrowLeft}{ArrowLeft}')
    expect(reading()).toHaveTextContent('198 lb')
  })

  it('reads the nearest point when tapped', async () => {
    fakeProgress('estimated_1rm', THREE)
    openApp('/progress/1')
    const chart = await screen.findByRole('img')
    fireEvent.pointerDown(chart, { clientX: Number(dots()[0].getAttribute('cx')) + 5 })
    expect(reading()).toHaveTextContent('198 lb')
  })

  it('still draws a single workout', async () => {
    fakeProgress('longest_hold', [point(10, '2026-12-01', 60)])
    openApp('/progress/1')
    expect(await screen.findByText('60 s', { selector: 'output' })).toBeInTheDocument()
    for (const value of [dots()[0].getAttribute('cx'), dots()[0].getAttribute('cy')]) expect(Number(value)).toBeGreaterThan(0)
  })

  it('switches exercise, including archived ones, and says when there are no sets', async () => {
    fakeProgress('estimated_1rm', THREE)
    const user = openApp('/progress')
    const picker = await screen.findByLabelText('Exercise')
    expect(screen.getByRole('option', { name: 'Old Press (archived)' })).toBeInTheDocument()
    await user.selectOptions(picker, 'Pull-up')
    expect(await screen.findByText('No sets logged yet')).toBeInTheDocument()
    expect(window.location.hash).toBe('#/progress/2')
  })
})
