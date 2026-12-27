// All server data lives in TanStack Query's cache, and every screen reads it through these hooks.
//
// Each piece of data has a key:
//   ["exercises"]               every exercise with its last sets, archived ones included
//   ["exercises", id, "sets"]   every set of one exercise
//   ["workouts"]                the list of workouts
//   ["workouts", id]            one workout with its sets
//
// After a change, we "invalidate" the keys it affects. Anything on screen under those keys
// re-fetches right away, and the rest re-fetches when it's next opened.
import { QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "./api";
import { setToken } from "./auth";
import type { ExerciseChanges, NewSet, SetEntry, SetValues, WorkoutDetail } from "./types";
import { toSessions } from "./workoutMath";

export function createQueryClient() {
    return new QueryClient({
        defaultOptions: {
            queries: {
                // Try once more if the server didn't answer. A 404 won't change, so don't repeat those.
                retry: (failures, error) => !(error instanceof api.ApiError) && failures < 1,
                // Without this, requests wait silently whenever the device is offline instead of showing an error
                networkMode: "always",
            },
            mutations: { networkMode: "always" },
        },
    });
}

// --- Login ---

export const useLogin = () => useMutation({ mutationFn: api.login, onSuccess: ({ token }) => setToken(token) });

// --- Reading ---

export const useExercises = () => useQuery({ queryKey: ["exercises"], queryFn: api.getExercises });

export const useWorkouts = () => useQuery({ queryKey: ["workouts"], queryFn: api.getWorkouts });

export const useWorkout = (id: number) =>
    useQuery({ queryKey: ["workouts", id], queryFn: () => api.getWorkout(id) });

export const useExerciseSets = (exerciseId: number) =>
    useQuery({ queryKey: ["exercises", exerciseId, "sets"], queryFn: () => api.getExerciseSets(exerciseId) });

// Everything done with one exercise, grouped by workout, newest first
export function useSessions(exerciseId: number) {
    const sets = useExerciseSets(exerciseId);
    const workouts = useWorkouts();
    return {
        sessions: sets.data && workouts.data ? toSessions(sets.data, workouts.data) : undefined,
        error: sets.error ?? workouts.error,
        refetch: () => { void sets.refetch(); void workouts.refetch(); },
    };
}

// --- Changing ---
// Returning the invalidate promise keeps the button in its "saving" state until the new data has arrived.
// Sets don't wait for that, see useApplySetChange.

export function useCreateExercise() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: api.createExercise,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ["exercises"] }),
    });
}

export function useUpdateExercise(id: number) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (changes: ExerciseChanges) => api.updateExercise(id, changes),
        // Its name and muscles also show up in the list of workouts
        onSuccess: () => Promise.all([
            queryClient.invalidateQueries({ queryKey: ["exercises"] }),
            queryClient.invalidateQueries({ queryKey: ["workouts"] }),
        ]),
    });
}

export function useCreateWorkout() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: api.createWorkout,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ["workouts"] }),
    });
}

export function useDeleteWorkout() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: api.deleteWorkout,
        onSuccess: () => Promise.all([
            // exact: only the list. The deleted workout is still on screen, and re-fetching it would 404.
            queryClient.invalidateQueries({ queryKey: ["workouts"], exact: true }),
            queryClient.invalidateQueries({ queryKey: ["exercises"] }),
        ]),
    });
}

// The API answers with the saved set, so put it on screen right away instead of waiting for a re-fetch.
// Then re-fetch everything a set can change: the workout's name, the list, and each exercise's history.
// ["workouts"] also covers ["workouts", id], because keys match by how they start.
function useApplySetChange() {
    const queryClient = useQueryClient();
    return (workoutId: number, change: (sets: SetEntry[]) => SetEntry[]) => {
        queryClient.setQueryData<WorkoutDetail>(["workouts", workoutId], (workout) =>
            workout && { ...workout, sets: change(workout.sets) });
        void queryClient.invalidateQueries({ queryKey: ["workouts"] });
        void queryClient.invalidateQueries({ queryKey: ["exercises"] });
    };
}

export function useLogSets(workoutId: number) {
    const apply = useApplySetChange();
    return useMutation({
        mutationFn: (sets: NewSet[]) => api.logSets(workoutId, sets),
        onSuccess: (saved) => apply(workoutId, (sets) => [...sets, ...saved]),
    });
}

export function useUpdateSet(setId: number) {
    const apply = useApplySetChange();
    return useMutation({
        mutationFn: (values: SetValues) => api.updateSet(setId, values),
        onSuccess: (saved) => apply(saved.workout_id, (sets) => sets.map((set) => (set.id === saved.id ? saved : set))),
    });
}

export function useDeleteSet() {
    const apply = useApplySetChange();
    return useMutation({
        mutationFn: api.deleteSet,
        onSuccess: (deleted) => apply(deleted.workout_id, (sets) => sets.filter((set) => set.id !== deleted.id)),
    });
}
