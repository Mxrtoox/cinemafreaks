import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { api, ApiError } from "../api";
import { godfather, inception, movies, pulpFiction } from "../test/fixtures";
import { adminUser, regularUser } from "../test/jwt";
import { renderApp } from "../test/render";
import { resetWatchlistCache, toggleWatchlist } from "../watchlist/watchlistStore";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  api: { listMovies: vi.fn(), getMovie: vi.fn(), deleteMovie: vi.fn() },
}));

const location = () => screen.getByTestId("location").textContent;

beforeEach(() => {
  vi.clearAllMocks();
  resetWatchlistCache();
  vi.mocked(api.listMovies).mockResolvedValue(movies);
  vi.mocked(api.getMovie).mockResolvedValue(inception);
});

describe("movie details", () => {
  test("a deep link shows the movie with its date written out and a link to IMDb", async () => {
    renderApp(undefined, { route: "/movies/1" });

    expect(await screen.findByRole("heading", { level: 1, name: "Inception" })).toBeInTheDocument();
    expect(api.getMovie).toHaveBeenCalledWith(1, expect.any(AbortSignal));
    expect(screen.getByText("Christopher Nolan")).toBeInTheDocument();
    expect(screen.getByText("23 July 2010")).toHaveAttribute("datetime", "2010-07-23");
    expect(screen.getByRole("img", { name: "Poster of Inception" })).toHaveAttribute("src", inception.imgSrc);
    const imdb = screen.getByRole("link", { name: "Inception on IMDb (opens in a new tab)" });
    expect(imdb).toHaveAttribute("href", inception.imdbLink);
    expect(imdb).toHaveAttribute("rel", expect.stringContaining("noopener"));
    expect(document.title).toBe("Inception (2010) · Cinema Freaks");
  });

  test("a movie without poster or IMDb link shows the placeholder and no dead link", async () => {
    vi.mocked(api.getMovie).mockResolvedValue(pulpFiction);
    renderApp(undefined, { route: "/movies/5" });

    expect(await screen.findByRole("img", { name: "Placeholder poster for Pulp Fiction" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /IMDb/ })).not.toBeInTheDocument();
    expect(screen.getByText("No description yet.")).toBeInTheDocument();
  });

  test("an IMDb link that is not http(s) is not rendered as a link", async () => {
    vi.mocked(api.getMovie).mockResolvedValue({ ...inception, imdbLink: "javascript:alert(1)" });
    renderApp(undefined, { route: "/movies/1" });

    await screen.findByRole("heading", { level: 1, name: "Inception" });
    expect(screen.queryByRole("link", { name: /IMDb/ })).not.toBeInTheDocument();
  });

  test("an unknown id gets the movie's own not-found state", async () => {
    vi.mocked(api.getMovie).mockRejectedValue(new ApiError(404, "Movie not found"));
    renderApp(undefined, { route: "/movies/999" });

    expect(await screen.findByRole("heading", { level: 1, name: "That movie is not in the catalogue" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse all movies" })).toHaveAttribute("href", "/movies");
  });

  test.each(["abc", "1.5", "-1", "1e3"])("the id %j is not found without asking the server", async (id) => {
    renderApp(undefined, { route: `/movies/${id}` });

    expect(await screen.findByRole("heading", { level: 1, name: "That movie is not in the catalogue" })).toBeInTheDocument();
    expect(api.getMovie).not.toHaveBeenCalled();
  });

  test("another failure can be retried", async () => {
    vi.mocked(api.getMovie).mockRejectedValueOnce(new ApiError(500, "Internal server error"));
    const { user } = renderApp(undefined, { route: "/movies/1" });

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Internal server error");
    await user.click(within(alert).getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Inception" })).toBeInTheDocument();
  });
});

describe("watchlist on the details page", () => {
  test("an anonymous visitor is invited to log in", async () => {
    renderApp(undefined, { route: "/movies/1" });

    expect(await screen.findByRole("link", { name: "Log in to save" })).toHaveAttribute("href", "/login");
    expect(screen.queryByRole("button", { name: /watchlist/ })).not.toBeInTheDocument();
  });

  test("a logged-in user toggles the movie, and it is stored for that user", async () => {
    const { user } = renderApp(undefined, { route: "/movies/1", user: regularUser });

    await user.click(await screen.findByRole("button", { name: "Add Inception to your watchlist" }));

    expect(screen.getByRole("button", { name: "Remove Inception from your watchlist" })).toHaveTextContent("On your watchlist");
    expect(window.localStorage.getItem(`cf.watchlist.${regularUser.id}`)).toBe("[1]");
    expect(window.localStorage.getItem(`cf.watchlist.${adminUser.id}`)).toBeNull();
  });
});

describe("watchlist page", () => {
  test("lists the user's saved movies, most recently added first", async () => {
    toggleWatchlist(regularUser.id, godfather.movieId);
    toggleWatchlist(regularUser.id, inception.movieId);
    toggleWatchlist(adminUser.id, pulpFiction.movieId);
    renderApp(undefined, { route: "/watchlist", user: regularUser });

    await screen.findByRole("heading", { level: 2, name: "Inception" });
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Inception", "The Godfather"]);
    expect(screen.getByText("2 movies to watch")).toBeInTheDocument();
  });

  test("removing a movie takes it off the page", async () => {
    toggleWatchlist(regularUser.id, inception.movieId);
    const { user } = renderApp(undefined, { route: "/watchlist", user: regularUser });

    await user.click(await screen.findByRole("button", { name: "Remove Inception from your watchlist" }));

    expect(await screen.findByRole("heading", { name: "Nothing on your watchlist yet" })).toBeInTheDocument();
  });

  test("an empty list, or one that only holds deleted movies, shows the empty state", async () => {
    toggleWatchlist(regularUser.id, 12345);
    renderApp(undefined, { route: "/watchlist", user: regularUser });

    expect(await screen.findByRole("heading", { name: "Nothing on your watchlist yet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse movies" })).toHaveAttribute("href", "/movies");
  });
});

describe("admin controls on the details page", () => {
  test.each([
    ["an anonymous visitor", null],
    ["a regular user", regularUser],
  ])("%s sees no edit or delete button", async (_, user) => {
    renderApp(undefined, { route: "/movies/1", user });
    await screen.findByRole("heading", { level: 1, name: "Inception" });

    expect(screen.queryByRole("button", { name: "Edit movie" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete movie" })).not.toBeInTheDocument();
  });

  test("an administrator can delete after confirming, and lands on the list", async () => {
    vi.mocked(api.deleteMovie).mockResolvedValue(undefined);
    const { user } = renderApp(undefined, { route: "/movies/1", user: adminUser });

    await user.click(await screen.findByRole("button", { name: "Delete movie" }));
    expect(api.deleteMovie).not.toHaveBeenCalled();
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete movie" }));

    await waitFor(() => expect(location()).toBe("/movies"));
    expect(api.deleteMovie).toHaveBeenCalledExactlyOnceWith(1);
    expect(await screen.findByText("“Inception” was deleted.")).toBeInTheDocument();
  });
});

describe("landing page", () => {
  test("shows the latest additions from the API, newest first", async () => {
    renderApp();

    await screen.findByRole("heading", { level: 3, name: "Pulp Fiction" });
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Pulp Fiction", "The Godfather", "Inception"]);
    expect(screen.getByRole("link", { name: /Browse the catalogue/ })).toHaveAttribute("href", "/movies");
  });

  test("a failed load does not take the page down and can be retried", async () => {
    vi.mocked(api.listMovies).mockRejectedValueOnce(new ApiError(0, "Cannot reach the server."));
    const { user } = renderApp();

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("The latest movies could not be loaded. Cannot reach the server.");
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();

    await user.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { level: 3, name: "Inception" })).toBeInTheDocument();
  });
});
