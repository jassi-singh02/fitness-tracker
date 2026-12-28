import type { Exercise, ExerciseChanges, NewExercise, NewSet, Progress, SetEntry, SetValues, Workout, WorkoutDetail } from "./types";
import { getToken, setToken } from "./auth";

// Empty in the live version, where the API is at the same address as the app
const BASE_URL = import.meta.env.VITE_API_URL ?? "";

// An error the server answered with, like a 404 or 422. Anything else means we never got an answer.
export class ApiError extends Error {
    status: number;
    constructor(status: number, message: string) {
        super(message);
        this.status = status;
    }
}

// Every call goes through here, so errors are handled in one place
async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
    const token = getToken();
    const headers: Record<string, string> = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (token !== null) headers["Authorization"] = `Bearer ${token}`;

    let res: Response;
    try {
        res = await fetch(`${BASE_URL}${path}`, {
            method,
            headers,
            body: body === undefined ? undefined : JSON.stringify(body),
        });
    } catch {
        // fetch only throws when it can't connect at all
        throw new Error("Can't reach the server. Check your connection and try again.");
    }
    // The login ran out, so go back to the login screen.
    // Unless a newer login has replaced it while this was on its way.
    if (res.status === 401 && token !== null && token === getToken()) setToken(null);
    if (!res.ok) {
        throw new ApiError(res.status, await readError(res));
    }
    return await res.json();
}

// The API sends { detail } and, for invalid input, a list of which fields were wrong
async function readError(res: Response): Promise<string> {
    const body = await res.json().catch(() => null);
    if (Array.isArray(body?.errors)) {
        return body.errors.map((e: { field: string; message: string }) => `${e.field}: ${e.message}`).join(". ");
    }
    return body?.detail ?? `Something went wrong (status ${res.status})`;
}

// --- Login ---

export const login = (password: string) => request<{ token: string }>("/login", "POST", { password });

// --- Exercises ---

// Includes archived ones, because old workouts still need their names.
// Screens that shouldn't show them filter on archived_at.
export const getExercises = () => request<Exercise[]>("/exercises?include_archived=true");
export const createExercise = (exercise: NewExercise) => request<Exercise>("/exercises", "POST", exercise);
export const updateExercise = (id: number, changes: ExerciseChanges) => request<Exercise>(`/exercises/${id}`, "PATCH", changes);
// Every set ever done, newest first. They only have a workout_id, so the dates come from getWorkouts.
export const getExerciseSets = (exerciseId: number) => request<SetEntry[]>(`/exercises/${exerciseId}/sets`);
export const getProgress = (exerciseId: number) => request<Progress>(`/exercises/${exerciseId}/progress`);

// --- Workouts ---

export const getWorkouts = () => request<Workout[]>("/workouts");
export const getWorkout = (id: number) => request<WorkoutDetail>(`/workouts/${id}`);
export const createWorkout = (performed_on: string) => request<Workout>("/workouts", "POST", { performed_on });
export const deleteWorkout = (id: number) => request<Workout>(`/workouts/${id}`, "DELETE");

// --- Sets ---

export const logSets = (workoutId: number, sets: NewSet[]) => request<SetEntry[]>(`/workouts/${workoutId}/sets`, "POST", sets);
export const updateSet = (id: number, values: SetValues) => request<SetEntry>(`/sets/${id}`, "PATCH", values);
export const deleteSet = (id: number) => request<SetEntry>(`/sets/${id}`, "DELETE");
