import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '../components/Button'
import { Screen } from '../components/Screen'
import { ScreenHeader } from '../components/ScreenHeader'
import { explain } from '../errors'
import { today } from '../format'
import { useCreateWorkout } from '../queries'

// For a workout you forgot to log on the day itself
export function NewWorkout() {
  const [date, setDate] = useState(today)
  const [mistake, setMistake] = useState(false)
  const createWorkout = useCreateWorkout()
  const navigate = useNavigate()

  function submit(event: FormEvent) {
    event.preventDefault()
    setMistake(date === '')
    if (date === '') return
    createWorkout.mutate(date, {
      // Open for editing right away, because an older workout is otherwise only for reading
      onSuccess: (workout) => navigate(`/workouts/${workout.id}${date === today() ? '' : '?edit=1'}`, { replace: true }),
    })
  }

  return (
    <Screen
      header={<ScreenHeader back={{ to: '/workouts', label: 'All workouts' }} title="Another date" />}
      bottom={
        <>
          {createWorkout.isError && <p className="error" role="alert">{explain(createWorkout.error)}</p>}
          <Button look="main" large type="submit" form="new-workout" disabled={createWorkout.isPending}>
            {createWorkout.isPending ? 'Starting' : 'Start workout'}
          </Button>
        </>
      }
    >
      <form id="new-workout" className="form" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="date">Date</label>
          <input
            id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)}
            aria-invalid={mistake} aria-describedby={mistake ? 'date-error' : undefined}
          />
          {mistake && <p className="error" id="date-error" role="alert">Pick a date.</p>}
        </div>
      </form>
    </Screen>
  )
}
