import type { Exercise } from "./types";
const BASE_URL = import.meta.env.VITE_API_URL

export async function getExercises(): Promise<Exercise[]> {
    const res = await fetch(`${BASE_URL}/exercises`);
    if (res.ok == false) {
        throw new Error(`Failed to load exercises (status ${res.status})`)
    }
    return await res.json();
}