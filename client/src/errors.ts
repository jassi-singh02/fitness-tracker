import { ApiError } from './api'

// What went wrong, in plain words. The API's own messages are written for developers, so they're never shown.
export function explain(error: Error | null): string {
  if (error instanceof ApiError) {
    return error.status >= 500
      ? 'The server had a problem. Try again in a minute.'
      : "The server didn't accept that. Go back and try again."
  }
  return "Can't reach the server. Check your connection and try again."
}

export const hasStatus = (error: Error | null, status: number) => error instanceof ApiError && error.status === status
