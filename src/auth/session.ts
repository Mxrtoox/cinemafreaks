import { jwtDecode } from "jwt-decode";
import type { User } from "../api";

/** localStorage key of the access token (the name the 2020 client already used). */
export const TOKEN_KEY = "id_token";

export interface Session {
  token: string;
  user: User;
  /** Expiry of the token, in ms since the epoch. */
  expiresAt: number;
}

/**
 * Reads the session out of an access token. Returns null for a missing,
 * malformed or expired token, or one without the claims the app needs.
 * The signature is not (and cannot be) checked here; the server does that.
 */
export function parseToken(token: string | null | undefined, now: number = Date.now()): Session | null {
  if (!token) return null;

  let claims: Record<string, unknown>;
  try {
    claims = jwtDecode<Record<string, unknown>>(token);
  } catch {
    return null;
  }

  const { id, username, firstName, lastName, isAdmin, exp } = claims;
  if (typeof id !== "number" || typeof username !== "string" || !username) return null;
  if (typeof exp !== "number" || exp * 1000 <= now) return null;

  return {
    token,
    user: {
      id,
      username,
      firstName: typeof firstName === "string" ? firstName : "",
      lastName: typeof lastName === "string" ? lastName : "",
      isAdmin: isAdmin === true,
    },
    expiresAt: exp * 1000,
  };
}

/** Persists the token, or forgets it when null. Storage failures are ignored. */
export function storeToken(token: string | null): void {
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Private mode or a full quota: the session then only lasts until reload.
  }
}

/** The session of the stored token; an unusable stored token is discarded. */
export function loadSession(): Session | null {
  let token: string | null;
  try {
    token = window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
  const session = parseToken(token);
  if (token && !session) storeToken(null);
  return session;
}

/** "Ada Lovelace", falling back to the username. */
export function displayName(user: User): string {
  return `${user.firstName} ${user.lastName}`.trim() || user.username;
}
