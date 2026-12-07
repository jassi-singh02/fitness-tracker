import { useEffect, useState } from 'react'
import type { Exercise } from "../types"
import { getExercises } from '../api'

export function ExerciseList() {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const exercisesRes = await getExercises()
        // Without "await" I get a Promise, not the list
        setExercises(exercisesRes)
      } catch (err) {
       // instanceof Error checks if it is an error object
       // ternary operator if error, then give the message, if not give "smth went wrong"
        setError(err instanceof Error ? err.message : "Something went wrong")
      } finally {
        // we set to false because loading is done after we get the exercise list res or the error
        setLoading(false)
      }
    }
    // we use the function now, load
    load();
  }, []);

  if (loading) return <p>Loading...</p>;
  
  if (error) return <p>{error}</p>
  
  if (exercises.length === 0) return <p>No exercises yet</p>

  return (
    <ul>
      {/* one <li> per exercise, showing its name */
      exercises.map((exercise) => <li key={exercise.id}>{exercise.name}</li>)}
    </ul>
  );
}