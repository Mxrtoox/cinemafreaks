import type { User } from "../api";

const base64Url = (value: unknown) =>
  btoa(JSON.stringify(value)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/** An unsigned token with the shape of the server's JWTs. The client never verifies signatures. */
export function makeToken(claims: Record<string, unknown>): string {
  return `${base64Url({ alg: "HS256", typ: "JWT" })}.${base64Url(claims)}.signature`;
}

export const regularUser: User = { id: 2, username: "test", firstName: "Test", lastName: "User", isAdmin: false };
export const adminUser: User = { id: 1, username: "admin", firstName: "Ada", lastName: "Admin", isAdmin: true };

/** A token for `user` that expires `ttlSeconds` from now (negative: already expired). */
export function tokenFor(user: User, ttlSeconds = 3600): string {
  const now = Math.floor(Date.now() / 1000);
  return makeToken({ ...user, iat: now, exp: now + ttlSeconds });
}
