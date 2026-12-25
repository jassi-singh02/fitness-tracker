import { useState } from 'react'
import type { FormEvent } from 'react'
import { useLogin } from '../queries'

export function Login() {
  const [password, setPassword] = useState('')
  const login = useLogin()

  function submit(event: FormEvent) {
    event.preventDefault()
    login.mutate(password)
  }

  return (
    <main>
      <h1>Fitness Tracker</h1>
      <form className="card" onSubmit={submit} aria-label="Log in">
        {/* There's only one user, but password managers want a username to save the password under */}
        <input type="text" name="username" autoComplete="username" value="me" readOnly hidden />
        <label className="field">
          <span>Password</span>
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {login.isError && <p className="error" role="alert">{login.error.message}</p>}
        <button className="primary" disabled={login.isPending}>
          {login.isPending ? 'Logging in...' : 'Log in'}
        </button>
      </form>
    </main>
  )
}
