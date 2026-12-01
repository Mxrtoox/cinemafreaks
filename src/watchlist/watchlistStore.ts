/**
 * Each user's watchlist: movie ids in the order they were added, kept in
 * localStorage under a key per user id (the server has no endpoint for it).
 */

const KEY_PREFIX = "cf.watchlist.";
const EMPTY: readonly number[] = Object.freeze([]);

export const watchlistKey = (userId: number) => `${KEY_PREFIX}${userId}`;

const listeners = new Set<() => void>();
/** Parsed lists by user, with the raw text they came from, so equal storage gives the same array. */
const cache = new Map<number, { raw: string | null; ids: readonly number[] }>();

function readRaw(userId: number): string | null {
  try {
    return window.localStorage.getItem(watchlistKey(userId));
  } catch {
    return null;
  }
}

/** Tolerates anything that might be in storage: a hand-edited or corrupt value is an empty list. */
function parse(raw: string | null): readonly number[] {
  if (raw === null) return EMPTY;
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return EMPTY;
    return [...new Set(value.filter((id): id is number => Number.isSafeInteger(id) && id > 0))];
  } catch {
    return EMPTY;
  }
}

/** The user's list. Returns the same array until the list changes. */
export function readWatchlist(userId: number): readonly number[] {
  const raw = readRaw(userId);
  const cached = cache.get(userId);
  if (cached && cached.raw === raw) return cached.ids;

  const ids = parse(raw);
  cache.set(userId, { raw, ids });
  return ids;
}

/** Adds the movie, or removes it if it is already there. Returns whether it is on the list now. */
export function toggleWatchlist(userId: number, movieId: number): boolean {
  const current = readWatchlist(userId);
  const listed = current.includes(movieId);
  const next = listed ? current.filter((id) => id !== movieId) : [...current, movieId];

  try {
    window.localStorage.setItem(watchlistKey(userId), JSON.stringify(next));
  } catch {
    // Storage is full or unavailable: the change then lives in memory until reload.
  }
  cache.set(userId, { raw: readRaw(userId), ids: next });
  listeners.forEach((listener) => listener());
  return !listed;
}

/** Calls `listener` when any watchlist changes, in this tab or another one. */
export function subscribeToWatchlists(listener: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key.startsWith(KEY_PREFIX)) listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** For tests: forget everything read so far. */
export function resetWatchlistCache(): void {
  cache.clear();
}

export { EMPTY as EMPTY_WATCHLIST };
