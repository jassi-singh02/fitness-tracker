import { useState } from 'react'
import type { FormEvent } from 'react'
import { Button } from '../components/Button'
import { explain, hasStatus } from '../errors'
import { useLogin } from '../queries'

export function Login() {
  const [password, setPassword] = useState('')
  const [checked, setChecked] = useState(false) // true once you've tried to log in
  const login = useLogin()

  const mistake = checked && password === '' ? 'Enter your password.' : hasStatus(login.error, 401) && 'Wrong password. Try again.'

  function submit(event: FormEvent) {
    event.preventDefault()
    setChecked(true)
    if (password !== '') login.mutate(password)
  }

  return (
    <div className="screen striped login">
      <img className="stripes" src="/supergraphic-corner.svg" alt="" />
      <main>
        <header className="header"><h1>Fitness Tracker</h1></header>
        <form id="login" className="form" onSubmit={submit} aria-label="Log in" noValidate>
          {/* There's only one user, but password managers want a username to save the password under */}
          <input type="text" name="username" autoComplete="username" value="me" readOnly hidden />
          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password" type="password" name="password" autoComplete="current-password"
              value={password} onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(mistake)} aria-describedby={mistake ? 'password-error' : undefined}
            />
            {mistake && <p className="error" id="password-error" role="alert">{mistake}</p>}
          </div>
        </form>
      </main>
      <div className="bottom">
        <div className="bottom-controls">
          {login.error && !hasStatus(login.error, 401) && <p className="error" role="alert">{explain(login.error)}</p>}
          <Button look="main" large type="submit" form="login" disabled={login.isPending}>{login.isPending ? 'Logging in' : 'Log in'}</Button>
        </div>
      </div>
    </div>
  )
}
