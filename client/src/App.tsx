import { HashRouter, Navigate, NavLink, Route, Routes } from 'react-router'
import { ExerciseList } from './pages/ExerciseList'
import { ProgressPage } from './pages/ProgressPage'
import { WorkoutDetail } from './pages/WorkoutDetail'
import { WorkoutList } from './pages/WorkoutList'

// The # in the address (/#/exercises) means any simple file host can serve the app,
// and refreshing or pressing back on a phone still lands on the right screen.
function App() {
  return (
    <HashRouter>
      <main>
        <Routes>
          <Route path="/workouts" element={<WorkoutList />} />
          <Route path="/workouts/:id" element={<WorkoutDetail />} />
          <Route path="/exercises" element={<ExerciseList />} />
          <Route path="/progress" element={<ProgressPage />} />
          <Route path="/progress/:exerciseId" element={<ProgressPage />} />
          <Route path="*" element={<Navigate to="/workouts" replace />} />
        </Routes>
      </main>
      <nav className="tabs" aria-label="Main">
        <NavLink to="/workouts">Workouts</NavLink>
        <NavLink to="/exercises">Exercises</NavLink>
        <NavLink to="/progress">Progress</NavLink>
      </nav>
    </HashRouter>
  )
}

export default App
