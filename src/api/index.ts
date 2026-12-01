import { createApiClient } from "./client";
import { createApi } from "./endpoints";

export { ApiError, isCanceled, toApiError } from "./client";
export type { Credentials, Movie, MovieInput, Registration, User } from "./types";

export const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/+$/, "");

export interface SessionBinding {
  getToken: () => string | null;
  onUnauthorized: (token: string) => void;
}

let session: SessionBinding = { getToken: () => null, onUnauthorized: () => {} };

/** Tells the API client where the access token lives and what to do when it is rejected. */
export function bindSession(binding: SessionBinding): void {
  session = binding;
}

/** The app's API, talking to `VITE_API_URL`. */
export const api = createApi(
  createApiClient({
    baseURL: API_URL,
    getToken: () => session.getToken(),
    onUnauthorized: (token) => session.onUnauthorized(token),
  }),
);
