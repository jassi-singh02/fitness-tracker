import { HashRouter, Navigate, NavLink, Route, Routes } from 'react-router'
import { ExerciseList } from './pages/ExerciseList'

// The # in the address (/#/exercises) means any simple file host can serve the app,
// and refreshing or pressing back on a phone still lands on the right screen.
function App() {
  return (
    <HashRouter>
      <main>
        <Routes>
          <Route path="/exercises" element={<ExerciseList />} />
          <Route path="*" element={<Navigate to="/exercises" replace />} />
        </Routes>
      </main>
      <nav className="tabs" aria-label="Main">
        <NavLink to="/exercises">Exercises</NavLink>
      </nav>
    </HashRouter>
  )
}

export default App
