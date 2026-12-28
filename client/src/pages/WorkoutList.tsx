import { useNavigate } from 'react-router'
import { Button, ButtonLink } from '../components/Button'
import { ListRow } from '../components/ListRow'
import { Screen } from '../components/Screen'
import { ScreenHeader } from '../components/ScreenHeader'
import { Empty, ErrorState, Loading } from '../components/States'
import { explain } from '../errors'
import { monthHeading, plural, today, toLocalDate, weekday } from '../format'
import { useCreateWorkout, useWorkouts } from '../queries'
import type { Workout } from '../types'
import { countSets, findCurrent, workoutName } from '../workoutMath'

// Every workout, newest first
export function WorkoutList() {
  const workouts = useWorkouts()
  const createWorkout = useCreateWorkout()
  const navigate = useNavigate()
  const current = workouts.data && findCurrent(workouts.data, today())

  const start = () =>
    createWorkout.mutate(today(), { onSuccess: (workout) => navigate(`/workouts/${workout.id}`) })

  return (
    <Screen
      tabs stripes
      header={<ScreenHeader title="Workouts" subtitle={monthHeading(today())} />}
      // Without the list there's no telling whether today already has a workout, so don't offer to start another
      bottom={!workouts.isError || workouts.data ? (
        <>
          {createWorkout.isError && <p className="error" role="alert">{explain(createWorkout.error)}</p>}
          {current
            ? <ButtonLink look="main" to={`/workouts/${current.id}`}>Continue workout</ButtonLink>
            : (
              <Button look="main" disabled={!workouts.data || createWorkout.isPending} onClick={start}>
                {createWorkout.isPending ? 'Starting' : 'Start workout'}
              </Button>
            )}
          <ButtonLink look="plain" to="/workouts/new">Another date</ButtonLink>
        </>
      ) : undefined}
    >
      {!workouts.data && (workouts.error
        ? <ErrorState message={explain(workouts.error)} onRetry={() => void workouts.refetch()} />
        : <Loading />)}
      {workouts.data?.length === 0 && <Empty>Start your first workout and it will show up here.</Empty>}
      {workouts.data && groupByMonth(workouts.data).map(([month, own]) => (
        <section key={month} aria-label={month}>
          {/* The header already names this month */}
          {month !== monthHeading(today()) && <h2 className="month">{month}</h2>}
          <ul className="list workouts">
            {own.map((workout) => <Row key={workout.id} workout={workout} isCurrent={workout.id === current?.id} />)}
          </ul>
        </section>
      ))}
    </Screen>
  )
}

function Row({ workout, isCurrent }: { workout: Workout; isCurrent: boolean }) {
  const { performed_on, muscle_groups, exercises } = workout
  return (
    <ListRow
      to={`/workouts/${workout.id}`}
      title={workoutName(muscle_groups)}
      detail={isCurrent ? `In progress, ${plural(countSets(muscle_groups), 'set')}` : exercises.join(', ') || 'No sets'}
      oneLine
      lead={
        <span className="day">
          <b>{toLocalDate(performed_on).getDate()}</b>
          <span>{weekday(performed_on)}</span>
        </span>
      }
    />
  )
}

function groupByMonth(workouts: Workout[]): [string, Workout[]][] {
  const months = new Map<string, Workout[]>()
  for (const workout of workouts) {
    const month = monthHeading(workout.performed_on)
    months.set(month, [...(months.get(month) ?? []), workout])
  }
  return [...months]
}
