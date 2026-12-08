import type { Exercise } from "./types";
const BASE_URL = import.meta.env.VITE_API_URL

export async function getExercises(): Promise<Exercise[]> {
    // will throw an error if the server is down "failed to fetch"
    const res = await fetch(`${BASE_URL}/exercises`);
    if (res.ok == false) {
        // will throw errorr if there is a server error
        throw new Error(`Failed to load exercises (status ${res.status})`)
    }
    return await res.json();
}