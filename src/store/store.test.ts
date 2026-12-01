import { beforeEach, describe, expect, test, vi } from "vitest";
import { api, ApiError, bindSession, type SessionBinding } from "../api";
import { parseToken, TOKEN_KEY } from "../auth/session";
import { adminUser, regularUser, tokenFor } from "../test/jwt";
import { loggedOut, login, register, sessionExpired } from "./authSlice";
import { dismissed, notify } from "./notificationsSlice";
import { connectApi, createAppStore } from "./store";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  api: { login: vi.fn(), register: vi.fn() },
  bindSession: vi.fn(),
}));

beforeEach(() => {
  window.localStorage.clear();
  vi.clearAllMocks();
});

describe("auth state", () => {
  test("starts logged out when nothing is stored", () => {
    expect(createAppStore().getState().auth.session).toBeNull();
  });

  test("is hydrated from the stored token", () => {
    window.localStorage.setItem(TOKEN_KEY, tokenFor(adminUser));

    expect(createAppStore().getState().auth.session?.user).toEqual(adminUser);
  });

  test.each([
    ["malformed", "garbage"],
    ["expired", tokenFor(regularUser, -60)],
  ])("starts logged out with a stored %s token", (_, token) => {
    window.localStorage.setItem(TOKEN_KEY, token);

    expect(createAppStore().getState().auth.session).toBeNull();
    expect(window.localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  test("login stores the session and the token", async () => {
    const token = tokenFor(regularUser);
    vi.mocked(api.login).mockResolvedValue(token);
    const store = createAppStore();

    await expect(store.dispatch(login({ username: "test", password: "123" }))).resolves.toEqual(regularUser);

    expect(api.login).toHaveBeenCalledWith({ username: "test", password: "123" });
    expect(store.getState().auth.session?.user).toEqual(regularUser);
    expect(window.localStorage.getItem(TOKEN_KEY)).toBe(token);
  });

  test("a failed login leaves the user logged out and passes the error on", async () => {
    vi.mocked(api.login).mockRejectedValue(new ApiError(401, "Incorrect username or password"));
    const store = createAppStore();

    await expect(store.dispatch(login({ username: "test", password: "x" }))).rejects.toMatchObject({ status: 401 });
    expect(store.getState().auth.session).toBeNull();
  });

  test("an unusable token from the server is an error, not a session", async () => {
    vi.mocked(api.login).mockResolvedValue("garbage");
    const store = createAppStore();

    await expect(store.dispatch(login({ username: "test", password: "123" }))).rejects.toBeInstanceOf(ApiError);
    expect(store.getState().auth.session).toBeNull();
    expect(window.localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  test("register logs the new user in", async () => {
    vi.mocked(api.register).mockResolvedValue(tokenFor(regularUser));
    const store = createAppStore();

    await store.dispatch(register({ username: "test", password: "123456", firstName: "Test", lastName: "User" }));

    expect(store.getState().auth.session?.user).toEqual(regularUser);
  });

  test("logout forgets the session and the stored token", () => {
    window.localStorage.setItem(TOKEN_KEY, tokenFor(regularUser));
    const store = createAppStore();

    store.dispatch(loggedOut());

    expect(store.getState().auth.session).toBeNull();
    expect(window.localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(store.getState().notifications.toasts).toEqual([]);
  });

  test("an expired session logs out and tells the user once", () => {
    const store = createAppStore(parseToken(tokenFor(regularUser)));

    store.dispatch(sessionExpired());
    store.dispatch(sessionExpired());

    expect(store.getState().auth.session).toBeNull();
    expect(store.getState().notifications.toasts).toEqual([
      expect.objectContaining({ severity: "warning", message: expect.stringContaining("session has expired") }),
    ]);
  });
});

describe("connectApi", () => {
  function connect() {
    const token = tokenFor(regularUser);
    const store = createAppStore(parseToken(token));
    connectApi(store);
    const binding = vi.mocked(bindSession).mock.lastCall?.[0] as SessionBinding;
    return { store, token, binding };
  }

  test("hands the current token to the API client", () => {
    const { store, token, binding } = connect();

    expect(binding.getToken()).toBe(token);
    store.dispatch(loggedOut());
    expect(binding.getToken()).toBeNull();
  });

  test("a 401 for the current token ends the session", () => {
    const { store, token, binding } = connect();

    binding.onUnauthorized(token);

    expect(store.getState().auth.session).toBeNull();
    expect(store.getState().notifications.toasts).toHaveLength(1);
  });

  test("a late 401 for an older token does not end the current session", () => {
    const { store, binding } = connect();

    binding.onUnauthorized("some.older.token");

    expect(store.getState().auth.session).not.toBeNull();
  });
});

test("toasts queue up and are dismissed by id", () => {
  const store = createAppStore(null);
  store.dispatch(notify("Saved", "success"));
  store.dispatch(notify("Heads up"));

  const [first, second] = store.getState().notifications.toasts;
  expect(first).toMatchObject({ message: "Saved", severity: "success" });
  expect(second).toMatchObject({ message: "Heads up", severity: "info" });

  store.dispatch(dismissed(first.id));
  expect(store.getState().notifications.toasts).toEqual([second]);
});
