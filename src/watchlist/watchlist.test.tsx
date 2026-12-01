import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, test } from "vitest";
import type { User } from "../api";
import { parseToken } from "../auth/session";
import { loggedOut } from "../store/authSlice";
import { createAppStore } from "../store/store";
import { adminUser, regularUser, tokenFor } from "../test/jwt";
import { useWatchlist } from "./useWatchlist";
import { readWatchlist, resetWatchlistCache, toggleWatchlist, watchlistKey } from "./watchlistStore";

beforeEach(() => {
  window.localStorage.clear();
  resetWatchlistCache();
});

describe("watchlist storage", () => {
  test("toggling adds, then removes, and reports the new state", () => {
    expect(toggleWatchlist(2, 5)).toBe(true);
    expect(toggleWatchlist(2, 7)).toBe(true);
    expect(readWatchlist(2)).toEqual([5, 7]);

    expect(toggleWatchlist(2, 5)).toBe(false);
    expect(readWatchlist(2)).toEqual([7]);
  });

  test("is persisted in localStorage under a key per user", () => {
    toggleWatchlist(2, 5);
    toggleWatchlist(1, 9);

    expect(JSON.parse(window.localStorage.getItem(watchlistKey(2)) ?? "null")).toEqual([5]);
    expect(JSON.parse(window.localStorage.getItem(watchlistKey(1)) ?? "null")).toEqual([9]);
    expect(readWatchlist(3)).toEqual([]);
  });

  test("survives a reload (a fresh read of what is in storage)", () => {
    toggleWatchlist(2, 5);
    resetWatchlistCache();

    expect(readWatchlist(2)).toEqual([5]);
  });

  test.each(["not json", "{}", '"5"', "null"])("treats the stored value %j as an empty list", (stored) => {
    window.localStorage.setItem(watchlistKey(2), stored);

    expect(readWatchlist(2)).toEqual([]);
  });

  test("drops entries that are not movie ids, and duplicates", () => {
    window.localStorage.setItem(watchlistKey(2), JSON.stringify([3, "4", null, 3, -1, 2.5, 8]));

    expect(readWatchlist(2)).toEqual([3, 8]);
  });

  test("returns the same array until the list changes", () => {
    toggleWatchlist(2, 5);
    const first = readWatchlist(2);

    expect(readWatchlist(2)).toBe(first);
    toggleWatchlist(2, 6);
    expect(readWatchlist(2)).not.toBe(first);
  });
});

describe("useWatchlist", () => {
  function setup(user: User | null) {
    const store = createAppStore(user ? parseToken(tokenFor(user)) : null);
    const wrapper = ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>;
    return { store, ...renderHook(() => useWatchlist(), { wrapper }) };
  }

  test("is disabled and empty when logged out", () => {
    const { result } = setup(null);

    act(() => result.current.toggle(5));

    expect(result.current.enabled).toBe(false);
    expect(result.current.ids).toEqual([]);
    expect(window.localStorage.length).toBe(0);
  });

  test("toggles movies for the logged-in user", () => {
    const { result } = setup(regularUser);

    act(() => result.current.toggle(5));
    expect(result.current.has(5)).toBe(true);
    expect(result.current.ids).toEqual([5]);

    act(() => result.current.toggle(5));
    expect(result.current.has(5)).toBe(false);
  });

  test("each user has their own list", () => {
    toggleWatchlist(adminUser.id, 1);
    const { result } = setup(regularUser);

    expect(result.current.ids).toEqual([]);
  });

  test("the list is kept across logout and login", () => {
    const first = setup(regularUser);
    act(() => first.result.current.toggle(5));
    act(() => {
      first.store.dispatch(loggedOut());
    });
    expect(first.result.current.ids).toEqual([]);
    first.unmount();

    expect(setup(regularUser).result.current.ids).toEqual([5]);
  });

  test("picks up a change made in another tab", () => {
    const { result } = setup(regularUser);
    const key = watchlistKey(regularUser.id);

    act(() => {
      window.localStorage.setItem(key, "[4]");
      window.dispatchEvent(new StorageEvent("storage", { key }));
    });

    expect(result.current.ids).toEqual([4]);
  });
});
