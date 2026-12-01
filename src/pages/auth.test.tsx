import { act, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api, ApiError } from "../api";
import { TOKEN_KEY } from "../auth/session";
import { movies } from "../test/fixtures";
import { adminUser, makeToken, regularUser, tokenFor } from "../test/jwt";
import { renderApp } from "../test/render";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  api: { listMovies: vi.fn(), login: vi.fn(), register: vi.fn() },
}));

const location = () => screen.getByTestId("location").textContent;

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.listMovies).mockResolvedValue(movies);
});

describe("login form", () => {
  test("validates before calling the server and focuses the first problem", async () => {
    const { user } = renderApp(undefined, { route: "/login" });
    const form = await screen.findByRole("form", { name: "Log in" });

    await user.click(within(form).getByRole("button", { name: "Log in" }));

    expect(within(form).getByText("Enter your username")).toBeInTheDocument();
    expect(within(form).getByText("Enter your password")).toBeInTheDocument();
    expect(within(form).getByRole("textbox", { name: "Username" })).toHaveFocus();
    expect(within(form).getByRole("textbox", { name: "Username" })).toBeInvalid();
    expect(api.login).not.toHaveBeenCalled();

    // Errors clear as the field is corrected.
    await user.type(within(form).getByRole("textbox", { name: "Username" }), "test");
    expect(within(form).queryByText("Enter your username")).not.toBeInTheDocument();
  });

  test("accepts the seed user's short password (no length rule on login)", async () => {
    vi.mocked(api.login).mockResolvedValue(tokenFor(regularUser));
    const { user, store } = renderApp(undefined, { route: "/login" });

    await user.type(await screen.findByRole("textbox", { name: "Username" }), " test ");
    await user.type(screen.getByLabelText(/^Password/), "123{Enter}");

    await waitFor(() => expect(location()).toBe("/"));
    expect(api.login).toHaveBeenCalledWith({ username: "test", password: "123" });
    expect(store.getState().auth.session?.user).toEqual(regularUser);
    expect(window.localStorage.getItem(TOKEN_KEY)).not.toBeNull();
    expect(await screen.findByText("Welcome back, Test.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Account menu, logged in as Test User" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Log in" })).not.toBeInTheDocument();
  });

  test("shows the server's error inline and lets the user try again", async () => {
    vi.mocked(api.login).mockRejectedValue(new ApiError(401, "Incorrect username or password"));
    const { user } = renderApp(undefined, { route: "/login" });

    await user.type(await screen.findByRole("textbox", { name: "Username" }), "test");
    await user.type(screen.getByLabelText(/^Password/), "wrong{Enter}");

    expect(await screen.findByRole("alert")).toHaveTextContent("Incorrect username or password");
    expect(screen.getByRole("button", { name: "Log in" })).toBeEnabled();
    expect(location()).toBe("/login");
  });

  test("the submit button is disabled while the request is pending", async () => {
    vi.mocked(api.login).mockReturnValue(new Promise(() => {}));
    const { user } = renderApp(undefined, { route: "/login" });

    await user.type(await screen.findByRole("textbox", { name: "Username" }), "test");
    await user.type(screen.getByLabelText(/^Password/), "123");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(screen.getByRole("button", { name: "Logging in…" })).toBeDisabled();
    expect(api.login).toHaveBeenCalledTimes(1);
  });

  test("the password can be shown and hidden", async () => {
    const { user } = renderApp(undefined, { route: "/login" });
    const password = await screen.findByLabelText(/^Password/);
    expect(password).toHaveAttribute("type", "password");

    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(password).toHaveAttribute("type", "text");

    await user.click(screen.getByRole("button", { name: "Hide password" }));
    expect(password).toHaveAttribute("type", "password");
  });
});

describe("register form", () => {
  async function fill(user: ReturnType<typeof renderApp>["user"], values: Record<string, string>) {
    const labels: Record<string, RegExp> = {
      firstName: /^First name/,
      lastName: /^Last name/,
      username: /^Username/,
      password: /^Password/,
      confirmPassword: /^Repeat password/,
    };
    for (const [field, value] of Object.entries(values)) {
      await user.type(screen.getByLabelText(labels[field]), value);
    }
  }

  test("applies the server's rules before sending anything", async () => {
    const { user } = renderApp(undefined, { route: "/register" });
    await screen.findByRole("form", { name: "Create an account" });

    await fill(user, { firstName: "Ada", username: "a b", password: "12345", confirmPassword: "123456" });
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(screen.getByText("Enter your last name")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Username/)).toBeInvalid();
    expect(screen.getByText("At least 6 characters", { selector: ".Mui-error" })).toBeInTheDocument();
    expect(screen.getByText("The passwords do not match")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Last name/)).toHaveFocus();
    expect(api.register).not.toHaveBeenCalled();
  });

  test("registers with firstName (not the old firtsName) and logs the new user in", async () => {
    vi.mocked(api.register).mockResolvedValue(tokenFor(regularUser));
    const { user } = renderApp(undefined, { route: "/register" });
    await screen.findByRole("form", { name: "Create an account" });

    await fill(user, { firstName: " Test ", lastName: "User", username: "test", password: "secret1", confirmPassword: "secret1" });
    await user.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => expect(location()).toBe("/"));
    expect(api.register).toHaveBeenCalledWith({ firstName: "Test", lastName: "User", username: "test", password: "secret1" });
    expect(await screen.findByText("Your account is ready. Welcome, Test!")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /logged in as Test User/ })).toBeInTheDocument();
  });

  test("a taken username is reported on the username field", async () => {
    vi.mocked(api.register).mockRejectedValue(new ApiError(409, "Username already exists"));
    const { user } = renderApp(undefined, { route: "/register" });
    await screen.findByRole("form", { name: "Create an account" });

    await fill(user, { firstName: "Ada", lastName: "L", username: "admin", password: "secret1", confirmPassword: "secret1" });
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("That username is already taken")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Username/)).toBeInvalid();
    expect(screen.getByLabelText(/^Username/)).toHaveFocus();

    // Editing the field withdraws what the server said about the old value.
    await user.type(screen.getByLabelText(/^Username/), "2");
    expect(screen.queryByText("That username is already taken")).not.toBeInTheDocument();
  });

  test("server validation messages land on the fields they name; the rest is shown above the form", async () => {
    vi.mocked(api.register).mockRejectedValue(new ApiError(400, "password must be at least 6 characters; something else is off"));
    const { user } = renderApp(undefined, { route: "/register" });
    await screen.findByRole("form", { name: "Create an account" });

    await fill(user, { firstName: "Ada", lastName: "L", username: "ada", password: "secret1", confirmPassword: "secret1" });
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Must be at least 6 characters")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("something else is off");
  });

  test("a rate-limit answer is shown as is", async () => {
    vi.mocked(api.register).mockRejectedValue(new ApiError(429, "Too many requests, please try again later"));
    const { user } = renderApp(undefined, { route: "/register" });
    await screen.findByRole("form", { name: "Create an account" });

    await fill(user, { firstName: "Ada", lastName: "L", username: "ada", password: "secret1", confirmPassword: "secret1" });
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Too many requests, please try again later");
  });
});

describe("route guards", () => {
  test.each(["/login", "/register"])("%s sends a logged-in user home", async (route) => {
    renderApp(undefined, { route, user: regularUser });

    await waitFor(() => expect(location()).toBe("/"));
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
  });

  test("/watchlist asks an anonymous visitor to log in, then brings them back", async () => {
    vi.mocked(api.login).mockResolvedValue(tokenFor(regularUser));
    const { user } = renderApp(undefined, { route: "/watchlist" });

    await waitFor(() => expect(location()).toBe("/login"));
    await user.type(await screen.findByRole("textbox", { name: "Username" }), "test");
    await user.type(screen.getByLabelText(/^Password/), "123{Enter}");

    await waitFor(() => expect(location()).toBe("/watchlist"));
    expect(await screen.findByRole("heading", { level: 1, name: "Your watchlist" })).toBeInTheDocument();
  });

  test("an unknown URL gets the 404 page", async () => {
    renderApp(undefined, { route: "/cookie-policy" });

    expect(screen.getByRole("heading", { level: 1, name: "This reel is missing" })).toBeInTheDocument();
    expect(screen.getByText("/cookie-policy", { selector: "code" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse movies" })).toHaveAttribute("href", "/movies");
    expect(document.title).toBe("Page not found · Cinema Freaks");
  });
});

describe("header", () => {
  test("anonymous: offers login and sign-up, no watchlist link", () => {
    renderApp();

    expect(screen.getByRole("link", { name: "Log in" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign up" })).toBeInTheDocument();
    expect(within(screen.getByRole("navigation", { name: "Main" })).queryByRole("link", { name: "Watchlist" })).not.toBeInTheDocument();
  });

  test("shows who is logged in, and whether they are an administrator", async () => {
    const { user } = renderApp(undefined, { user: adminUser });

    await user.click(screen.getByRole("button", { name: "Account menu, logged in as Ada Admin" }));

    const menu = await screen.findByRole("menu");
    expect(within(menu).getByText("Ada Admin")).toBeInTheDocument();
    expect(within(menu).getByText("@admin")).toBeInTheDocument();
    expect(within(menu).getByText("Administrator")).toBeInTheDocument();
  });

  test("logging out clears the session and the stored token", async () => {
    const { user, store } = renderApp(undefined, { user: regularUser });

    await user.click(screen.getByRole("button", { name: /Account menu/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Log out" }));

    expect(store.getState().auth.session).toBeNull();
    expect(window.localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(await screen.findByRole("link", { name: "Log in" })).toBeInTheDocument();
    expect(screen.getByText(/You are logged out/)).toBeInTheDocument();
  });

  test("the theme toggle switches and remembers the choice", async () => {
    const { user } = renderApp();

    await user.click(screen.getByRole("button", { name: "Switch to the light theme" }));

    expect(screen.getByRole("button", { name: "Switch to the dark theme" })).toBeInTheDocument();
    expect(window.localStorage.getItem("cf.color-mode")).toBe("light");
  });
});

describe("session expiry", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test("the user is logged out, and told, at the moment the token expires", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    const { store } = renderApp(undefined, { user: regularUser });
    expect(screen.getByRole("button", { name: /Account menu/ })).toBeInTheDocument();

    // renderApp issues a one-hour token.
    await act(() => vi.advanceTimersByTimeAsync(59 * 60 * 1000));
    expect(store.getState().auth.session).not.toBeNull();

    await act(() => vi.advanceTimersByTimeAsync(61 * 1000));
    expect(store.getState().auth.session).toBeNull();
    expect(screen.getByText("Your session has expired. Please log in again.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Log in" })).toBeInTheDocument();
  });

  test("a malformed stored token does not break the movies page", async () => {
    window.localStorage.setItem(TOKEN_KEY, "definitely-not-a-jwt");
    const { createAppStore } = await import("../store/store");
    expect(createAppStore().getState().auth.session).toBeNull();
    expect(window.localStorage.getItem(TOKEN_KEY)).toBeNull();

    window.localStorage.setItem(TOKEN_KEY, makeToken({ id: "x" }));
    renderApp(undefined, { route: "/movies" });
    expect(await screen.findByRole("heading", { level: 2, name: "Inception" })).toBeInTheDocument();
  });
});
