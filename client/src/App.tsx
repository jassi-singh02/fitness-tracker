import { useState } from 'react'
import { ExerciseList } from "./pages/ExerciseList"

function App() {
  const [exerciseState, setExerciseListState] = useState([])

  return (
  <div> 
   <h1>Fitness Tracker App</h1>
   <ExerciseList />
   </div>
  )
}

export default App
