// All server data lives in TanStack Query's cache, and every screen reads it through these hooks.
//
// Each piece of data has a key:
//   ["exercises"]         every exercise, archived ones included
//   ["workouts"]          the list of workouts
//   ["workouts", id]      one workout with its sets and label
//   ["progress", id]      one exercise's progress line
//
// After a change, we "invalidate" the keys it affects. Anything on screen under those keys
// re-fetches right away, and the rest re-fetches when it's next opened.
import { QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "./api";
import { setToken } from "./auth";
import type { NewSet, SetValues } from "./types";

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

export const useProgress = (exerciseId: number) =>
    useQuery({ queryKey: ["progress", exerciseId], queryFn: () => api.getProgress(exerciseId) });

// --- Changing ---
// Returning the invalidate promise keeps the button in its "saving" state until the new data has arrived.

export function useCreateExercise() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: api.createExercise,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ["exercises"] }),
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
            queryClient.invalidateQueries({ queryKey: ["progress"] }),
        ]),
    });
}

// Any change to a set can change the workout's sets and label, the workout list, and progress.
// ["workouts"] also covers ["workouts", id], because keys match by how they start.
function useRefetchAfterSetChange() {
    const queryClient = useQueryClient();
    return () => Promise.all([
        queryClient.invalidateQueries({ queryKey: ["workouts"] }),
        queryClient.invalidateQueries({ queryKey: ["progress"] }),
    ]);
}

export function useLogSets(workoutId: number) {
    const refetch = useRefetchAfterSetChange();
    return useMutation({ mutationFn: (sets: NewSet[]) => api.logSets(workoutId, sets), onSuccess: refetch });
}

export function useUpdateSet(setId: number) {
    const refetch = useRefetchAfterSetChange();
    return useMutation({ mutationFn: (values: SetValues) => api.updateSet(setId, values), onSuccess: refetch });
}

export function useDeleteSet(setId: number) {
    const refetch = useRefetchAfterSetChange();
    return useMutation({ mutationFn: () => api.deleteSet(setId), onSuccess: refetch });
}
