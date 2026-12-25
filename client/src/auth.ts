// Keeps the login token in localStorage, so closing the app doesn't log you out
import { useSyncExternalStore } from "react";

const KEY = "token";
const listeners = new Set<() => void>();

export const getToken = () => localStorage.getItem(KEY);

export function setToken(token: string | null) {
    if (token === null) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, token);
    listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}

// Re-renders whatever uses it when the token changes, so a 401 anywhere brings up the login screen
export const useIsLoggedIn = () => useSyncExternalStore(subscribe, () => getToken() !== null);
