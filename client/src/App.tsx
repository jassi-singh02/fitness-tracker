import { useLayoutEffect } from 'react'
import { HashRouter, Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router'
import { useIsLoggedIn } from './auth'
import { AddExercise } from './pages/AddExercise'
import { AddSet } from './pages/AddSet'
import { EditExercise } from './pages/EditExercise'
import { EditSet } from './pages/EditSet'
import { ExerciseDetail } from './pages/ExerciseDetail'
import { ExerciseList } from './pages/ExerciseList'
import { Login } from './pages/Login'
import { NewExercise } from './pages/NewExercise'
import { NewWorkout } from './pages/NewWorkout'
import { ProgressPage } from './pages/ProgressPage'
import { WorkoutDetail } from './pages/WorkoutDetail'
import { WorkoutList } from './pages/WorkoutList'

// A new screen starts at the top. Going back with the phone's own gesture keeps your place.
function ScrollToTop() {
  const { pathname } = useLocation()
  const isBack = useNavigationType() === 'POP'
  useLayoutEffect(() => {
    if (!isBack) window.scrollTo(0, 0)
  }, [pathname, isBack])
  return null
}

// The # in the address (/#/exercises) means any simple file host can serve the app,
// and refreshing or pressing back on a phone still lands on the right screen.
function App() {
  // The address doesn't change, so logging in brings you back to the screen you were on
  if (!useIsLoggedIn()) return <Login />

  return (
    <HashRouter>
      <ScrollToTop />
      <Routes>
        <Route path="/workouts" element={<WorkoutList />} />
        <Route path="/workouts/new" element={<NewWorkout />} />
        <Route path="/workouts/:id" element={<WorkoutDetail />} />
        <Route path="/workouts/:id/add" element={<AddExercise />} />
        <Route path="/workouts/:id/exercises/:exerciseId" element={<AddSet />} />
        <Route path="/workouts/:id/sets/:setId" element={<EditSet />} />
        <Route path="/workouts/:id/new-exercise" element={<NewExercise />} />
        <Route path="/exercises" element={<ExerciseList />} />
        <Route path="/exercises/new" element={<NewExercise />} />
        <Route path="/exercises/:exerciseId" element={<ExerciseDetail />} />
        <Route path="/exercises/:exerciseId/edit" element={<EditExercise />} />
        <Route path="/progress" element={<ProgressPage />} />
        <Route path="/progress/:exerciseId" element={<ProgressPage />} />
        <Route path="*" element={<Navigate to="/workouts" replace />} />
      </Routes>
    </HashRouter>
  )
}

export default App
