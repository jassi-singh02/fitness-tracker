import { useState } from 'react'
import { ButtonLink } from '../components/Button'
import { ListRow } from '../components/ListRow'
import { Screen } from '../components/Screen'
import { ScreenHeader } from '../components/ScreenHeader'
import { Empty, ErrorState, Loading } from '../components/States'
import { explain } from '../errors'
import { shortDay } from '../format'
import { MAIN_GROUPS, mainGroupOf } from '../muscles'
import { useExercises } from '../queries'
import type { Exercise } from '../types'
import { recentFirst } from '../workoutMath'

const ALL = 'All'

export function ExerciseList() {
  const exercises = useExercises()
  const [search, setSearch] = useState('')
  const [group, setGroup] = useState(ALL)

  // Archived exercises keep their history, but they don't belong in this list
  const active = recentFirst((exercises.data ?? []).filter((exercise) => exercise.archived_at === null))
  const typed = search.trim().toLowerCase()
  const found = active.filter((exercise) =>
    exercise.name.toLowerCase().includes(typed) && (group === ALL || mainGroupOf(exercise.muscle_group) === group))

  return (
    <Screen
      tabs
      header={<ScreenHeader title="Exercises" />}
      bottom={<ButtonLink look="main" to="/exercises/new">New exercise</ButtonLink>}
    >
      <label className="search">
        <svg className="icon" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="11" cy="11" r="7" /><path d="M16.5 16.5L21 21" />
        </svg>
        <input
          type="search" aria-label="Find an exercise" placeholder="Find an exercise" autoComplete="off" enterKeyHint="search"
          value={search} onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      <div className="filters" role="group" aria-label="Muscle group">
        {[ALL, ...Object.keys(MAIN_GROUPS)].map((name) => (
          <button className="pill" type="button" key={name} aria-pressed={name === group} onClick={() => setGroup(name)}>{name}</button>
        ))}
      </div>

      {!exercises.data && (exercises.error
        ? <ErrorState message={explain(exercises.error)} onRetry={() => void exercises.refetch()} />
        : <Loading />)}
      {exercises.data && found.length === 0 && (
        <Empty>{active.length === 0 ? 'Create your first exercise and it will show up here.' : 'No exercises match. Try another name or muscle group.'}</Empty>
      )}
      <ul className="list">
        {found.map((exercise) => (
          <ListRow key={exercise.id} to={`/exercises/${exercise.id}`} title={exercise.name} detail={describe(exercise)} />
        ))}
      </ul>
    </Screen>
  )
}

function describe({ muscle_group, last_performed_on }: Exercise): string {
  return `${mainGroupOf(muscle_group)}, ${last_performed_on ? `last done ${shortDay(last_performed_on)}` : 'not done yet'}`
}
