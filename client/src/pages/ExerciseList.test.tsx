import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { bench, fakeApi, oldPress, openApp, pullup, reply } from '../test/helpers'

describe('the list', () => {
  it('shows a loading message, then the exercises without archived ones', async () => {
    fakeApi({ 'GET /exercises': [bench, oldPress, pullup] })
    openApp('/exercises')
    expect(screen.getByText('Loading...')).toBeInTheDocument()
    expect(await screen.findByText('Bench Press')).toBeInTheDocument()
    expect(screen.getByText('Chest, Triceps')).toBeInTheDocument()
    expect(screen.getByText('Pull-up')).toBeInTheDocument()
    expect(screen.queryByText('Old Press')).not.toBeInTheDocument()
  })

  it('says when there are none', async () => {
    fakeApi({ 'GET /exercises': [] })
    openApp('/exercises')
    expect(await screen.findByText('No exercises yet')).toBeInTheDocument()
  })

  it('shows the error the API sent', async () => {
    fakeApi({ 'GET /exercises': reply(500, { detail: 'Internal Server Error' }) })
    openApp('/exercises')
    expect(await screen.findByRole('alert')).toHaveTextContent('Internal Server Error')
  })

  it('says so when the API is not running', async () => {
    vi.stubGlobal('fetch', async () => { throw new TypeError('Failed to fetch') })
    openApp('/exercises')
    // It tries twice before giving up, so this takes about a second
    expect(await screen.findByRole('alert', {}, { timeout: 4000 })).toHaveTextContent("Can't reach the server")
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
    await screen.findByText('Bench Press')

    await user.click(screen.getByRole('button', { name: 'New exercise' }))
    await user.type(screen.getByLabelText('Name'), 'Chin-up')
    await user.selectOptions(screen.getByLabelText('Main muscle'), 'Lats')
    await user.click(screen.getByLabelText('Biceps'))
    await user.click(screen.getByLabelText('My bodyweight'))
    await user.click(screen.getByRole('button', { name: 'Save exercise' }))

    expect(await screen.findByText('Chin-up')).toBeInTheDocument()
    expect(screen.queryByRole('form')).not.toBeInTheDocument()
    expect(calls.find((c) => c.route === 'POST /exercises')?.body).toEqual({
      name: 'Chin-up', muscle_group: 'Lats', secondary_muscle_groups: ['Biceps'], load_type: 'bodyweight', measured_by: 'reps',
    })
  })

  it('warns about a near-duplicate name but still allows it', async () => {
    fakeApi({ 'GET /exercises': [bench, oldPress] })
    const user = openApp('/exercises')
    await screen.findByText('Bench Press')
    await user.click(screen.getByRole('button', { name: 'New exercise' }))

    await user.type(screen.getByLabelText('Name'), 'bench')
    expect(screen.getByText(/You already have Bench Press\./)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save exercise' })).toBeEnabled()

    await user.clear(screen.getByLabelText('Name'))
    await user.type(screen.getByLabelText('Name'), 'old press')
    expect(screen.getByText(/Old Press \(archived\)/)).toBeInTheDocument()
  })

  it('keeps the form open and shows the message when the name is taken', async () => {
    fakeApi({
      'GET /exercises': [bench],
      'POST /exercises': reply(409, { detail: 'Bench Press already exists' }),
    })
    const user = openApp('/exercises')
    await user.click(screen.getByRole('button', { name: 'New exercise' }))
    await user.type(screen.getByLabelText('Name'), 'Bench Press')
    await user.selectOptions(screen.getByLabelText('Main muscle'), 'Chest')
    await user.click(screen.getByRole('button', { name: 'Save exercise' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Bench Press already exists')
    expect(screen.getByLabelText('Name')).toHaveValue('Bench Press')
  })

  it('never lets the main muscle also be one of the others', async () => {
    const calls = fakeApi({ 'GET /exercises': [], 'POST /exercises': bench })
    const user = openApp('/exercises')
    await user.click(screen.getByRole('button', { name: 'New exercise' }))
    const form = within(screen.getByRole('form', { name: 'New exercise' }))
    await user.type(form.getByLabelText('Name'), 'Dip')
    await user.click(form.getByLabelText('Triceps'))
    await user.selectOptions(form.getByLabelText('Main muscle'), 'Triceps')
    expect(form.queryByLabelText('Triceps')).not.toBeInTheDocument()

    await user.click(form.getByRole('button', { name: 'Save exercise' }))
    await waitFor(() => expect(calls.some((c) => c.route === 'POST /exercises')).toBe(true))
    expect(calls.find((c) => c.route === 'POST /exercises')?.body).toMatchObject({
      muscle_group: 'Triceps', secondary_muscle_groups: [],
    })
  })
})
