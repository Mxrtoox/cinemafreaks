import { useCallback, useSyncExternalStore } from "react";
import { useUser } from "../store/hooks";
import { EMPTY_WATCHLIST, readWatchlist, subscribeToWatchlists, toggleWatchlist } from "./watchlistStore";

export interface Watchlist {
  /** False when nobody is logged in; the list is then empty and cannot be changed. */
  enabled: boolean;
  /** Movie ids, oldest addition first. */
  ids: readonly number[];
  has: (movieId: number) => boolean;
  toggle: (movieId: number) => void;
}

/** The logged-in user's watchlist. Every component using it sees changes immediately. */
export function useWatchlist(): Watchlist {
  const userId = useUser()?.id ?? null;
  const ids = useSyncExternalStore(subscribeToWatchlists, () => (userId === null ? EMPTY_WATCHLIST : readWatchlist(userId)));

  const has = useCallback((movieId: number) => ids.includes(movieId), [ids]);
  const toggle = useCallback(
    (movieId: number) => {
      if (userId !== null) toggleWatchlist(userId, movieId);
    },
    [userId],
  );

  return { enabled: userId !== null, ids, has, toggle };
}
