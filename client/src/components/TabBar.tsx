import { NavLink } from 'react-router'

export function TabBar() {
  return (
    <nav className="tabs" aria-label="Main">
      <NavLink to="/workouts">Workouts</NavLink>
      <NavLink to="/exercises">Exercises</NavLink>
      <NavLink to="/progress">Progress</NavLink>
    </nav>
  )
}
