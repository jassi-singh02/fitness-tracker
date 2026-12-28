import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { getToken } from '../auth'
import { bench, fakeApi, openApp, reply } from '../test/helpers'

describe('logging in', () => {
  it('asks for the password, then opens the screen you wanted', async () => {
    const calls = fakeApi({ 'POST /login': { token: 'new-token' }, 'GET /exercises': [bench] })
    const user = openApp('/exercises', null)
    expect(calls).toHaveLength(0)
    await user.type(screen.getByLabelText('Password'), 'my password')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByText('Bench Press')).toBeInTheDocument()
    expect(calls[0]).toMatchObject({ route: 'POST /login', body: { password: 'my password' }, token: null })
    expect(calls[1]).toMatchObject({ route: 'GET /exercises', token: 'Bearer new-token' })
  })

  it('says when the password is wrong', async () => {
    fakeApi({ 'POST /login': reply(401, { detail: 'Wrong password' }) })
    const user = openApp('/workouts', null)
    await user.type(screen.getByLabelText('Password'), 'nope')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong password')
    expect(getToken()).toBeNull()
  })
})

it('goes back to the login screen when the login has run out', async () => {
  fakeApi({ 'GET /workouts': reply(401, { detail: 'Please log in' }) })
  openApp('/workouts', 'old-token')
  expect(await screen.findByLabelText('Password')).toBeInTheDocument()
  expect(getToken()).toBeNull()
})

it('stays logged in when something else goes wrong', async () => {
  fakeApi({ 'GET /workouts': reply(500, { detail: 'Internal Server Error' }) })
  openApp('/workouts')
  expect(await screen.findByRole('alert')).toHaveTextContent('The server had a problem')
  expect(getToken()).toBe('test-token')
})
