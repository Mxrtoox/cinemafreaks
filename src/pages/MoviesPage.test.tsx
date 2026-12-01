import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { api, ApiError, type Movie } from "../api";
import { deferred, godfather, inception, movies, pulpFiction } from "../test/fixtures";
import { adminUser, regularUser } from "../test/jwt";
import { renderApp } from "../test/render";
import { PAGE_SIZE } from "./MoviesPage";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  api: { listMovies: vi.fn(), deleteMovie: vi.fn() },
}));

const listMovies = vi.mocked(api.listMovies);
const shownTitles = () => screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
const location = () => screen.getByTestId("location").textContent;

beforeEach(() => {
  vi.clearAllMocks();
  listMovies.mockResolvedValue(movies);
});

describe("loading, empty and error states", () => {
  test("shows skeletons while loading, then the movies", async () => {
    const request = deferred<Movie[]>();
    listMovies.mockReturnValue(request.promise);
    renderApp(undefined, { route: "/movies" });

    expect(await screen.findByRole("status", { name: "Loading movies" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 2 })).not.toBeInTheDocument();

    request.resolve(movies);

    expect(await screen.findByRole("heading", { level: 2, name: "Inception" })).toBeInTheDocument();
    expect(screen.queryByRole("status", { name: "Loading movies" })).not.toBeInTheDocument();
    expect(screen.getByText("3 movies")).toBeInTheDocument();
    expect(document.title).toBe("Movies · Cinema Freaks");
  });

  test("each card links to the movie's page and shows year and director", async () => {
    renderApp(undefined, { route: "/movies" });

    const link = await screen.findByRole("link", { name: /Inception/ });
    expect(link).toHaveAttribute("href", "/movies/1");
    expect(within(link).getByText(/2010 · Christopher Nolan/)).toBeInTheDocument();
  });

  test("an empty catalogue says so", async () => {
    listMovies.mockResolvedValue([]);
    renderApp(undefined, { route: "/movies" });

    expect(await screen.findByRole("heading", { name: "The catalogue is empty" })).toBeInTheDocument();
  });

  test("a failed load shows the server's message and retries on demand", async () => {
    listMovies.mockRejectedValueOnce(new ApiError(0, "Cannot reach the server. Check your connection and try again."));
    const { user } = renderApp(undefined, { route: "/movies" });

    const alert = await screen.findByRole("alert");
    expect(within(alert).getByRole("heading", { name: "The movies could not be loaded" })).toBeInTheDocument();
    expect(within(alert).getByText(/Cannot reach the server/)).toBeInTheDocument();

    await user.click(within(alert).getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("heading", { level: 2, name: "Inception" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(listMovies).toHaveBeenCalledTimes(2);
  });
});

describe("posters", () => {
  test("a movie without a poster gets a generated placeholder, one with a poster gets its image", async () => {
    renderApp(undefined, { route: "/movies" });

    const godfatherCard = (await screen.findByRole("link", { name: /The Godfather/ })).closest("article")!;
    expect(within(godfatherCard).getByTestId("poster-placeholder")).toHaveTextContent("G");

    const inceptionCard = screen.getByRole("link", { name: /Inception/ }).closest("article")!;
    expect(inceptionCard.querySelector("img")).toHaveAttribute("src", inception.imgSrc);
    expect(within(inceptionCard).queryByTestId("poster-placeholder")).not.toBeInTheDocument();
  });

  test("a poster that fails to load falls back to the placeholder", async () => {
    renderApp(undefined, { route: "/movies" });
    const card = (await screen.findByRole("link", { name: /Inception/ })).closest("article")!;

    fireEvent.error(card.querySelector("img")!);

    expect(card.querySelector("img")).not.toBeInTheDocument();
    expect(within(card).getByTestId("poster-placeholder")).toHaveTextContent("I");
  });

  test("a poster source that is neither http(s) nor a path is never used", async () => {
    listMovies.mockResolvedValue([{ ...inception, imgSrc: "javascript:alert(1)" }]);
    renderApp(undefined, { route: "/movies" });
    const card = (await screen.findByRole("link", { name: /Inception/ })).closest("article")!;

    expect(card.querySelector("img")).not.toBeInTheDocument();
  });
});

describe("search", () => {
  test("typing searches on the server after a pause and puts the text in the URL", async () => {
    const { user } = renderApp(undefined, { route: "/movies" });
    await screen.findByRole("heading", { level: 2, name: "Inception" });
    listMovies.mockResolvedValue([godfather]);

    await user.type(screen.getByRole("textbox", { name: "Search" }), "copp");

    await waitFor(() => expect(location()).toBe("/movies?q=copp"));
    await waitFor(() => expect(shownTitles()).toEqual(["The Godfather"]));
    // Debounced: one request for the finished word, none for "c", "co", "cop".
    expect(listMovies.mock.calls.map(([q]) => q)).toEqual([undefined, "copp"]);
    expect(screen.getByText("1 movie found")).toBeInTheDocument();
    expect(document.title).toBe("“copp” in Movies · Cinema Freaks");
  });

  test("a search in the URL is applied on load, so links can be shared", async () => {
    listMovies.mockResolvedValue([inception]);
    renderApp(undefined, { route: "/movies?q=nolan" });

    expect(await screen.findByRole("heading", { level: 2, name: "Inception" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Search" })).toHaveValue("nolan");
    expect(listMovies).toHaveBeenCalledWith("nolan", expect.any(AbortSignal));
  });

  test("no matches offers to clear the search, which restores the list", async () => {
    listMovies.mockImplementation(async (q) => (q ? [] : movies));
    const { user } = renderApp(undefined, { route: "/movies?q=zzz" });

    expect(await screen.findByRole("heading", { name: "No movies match" })).toBeInTheDocument();
    expect(screen.getByText(/Nothing in the catalogue has “zzz”/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Clear search and filters" }));

    expect(await screen.findByRole("heading", { level: 2, name: "Inception" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Search" })).toHaveValue("");
    expect(location()).toBe("/movies");
  });

  test("the clear button in the box empties the search", async () => {
    listMovies.mockImplementation(async (q) => (q ? [inception] : movies));
    const { user } = renderApp(undefined, { route: "/movies?q=nolan" });
    await screen.findByRole("heading", { level: 2, name: "Inception" });

    await user.click(screen.getByRole("button", { name: "Clear search" }));

    await waitFor(() => expect(location()).toBe("/movies"));
    await waitFor(() => expect(shownTitles()).toHaveLength(3));
  });
});

describe("sorting and filtering", () => {
  test("sorts by title by default, ignoring a leading article", async () => {
    renderApp(undefined, { route: "/movies" });
    await screen.findByRole("heading", { level: 2, name: "Inception" });

    expect(shownTitles()).toEqual(["The Godfather", "Inception", "Pulp Fiction"]);
  });

  test("choosing another order re-sorts and is reflected in the URL", async () => {
    const { user } = renderApp(undefined, { route: "/movies" });
    await screen.findByRole("heading", { level: 2, name: "Inception" });

    await user.click(screen.getByRole("combobox", { name: "Sort by" }));
    await user.click(screen.getByRole("option", { name: "Newest first" }));

    expect(shownTitles()).toEqual(["Inception", "Pulp Fiction", "The Godfather"]);
    expect(location()).toBe("/movies?sort=date-desc");
    // Sorting happens in the browser; no new request.
    expect(listMovies).toHaveBeenCalledTimes(1);
  });

  test.each([
    ["title-desc", ["Pulp Fiction", "Inception", "The Godfather"]],
    ["date-asc", ["The Godfather", "Pulp Fiction", "Inception"]],
    ["date-desc", ["Inception", "Pulp Fiction", "The Godfather"]],
    ["nonsense", ["The Godfather", "Inception", "Pulp Fiction"]],
  ])("?sort=%s is applied on load", async (sort, expected) => {
    renderApp(undefined, { route: `/movies?sort=${sort}` });
    await screen.findByRole("heading", { level: 2, name: "Inception" });

    expect(shownTitles()).toEqual(expected);
  });

  test("filters by decade, offering only decades that have movies", async () => {
    const { user } = renderApp(undefined, { route: "/movies" });
    await screen.findByRole("heading", { level: 2, name: "Inception" });

    await user.click(screen.getByRole("combobox", { name: "Decade" }));
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(["All decades", "2010s", "1990s", "1970s"]);
    await user.click(screen.getByRole("option", { name: "1990s" }));

    expect(shownTitles()).toEqual([pulpFiction.title]);
    expect(location()).toBe("/movies?decade=1990");
    expect(screen.getByText("1 movie found")).toBeInTheDocument();
  });

  test("search, sort and decade combine in the URL", async () => {
    renderApp(undefined, { route: "/movies?q=o&sort=date-asc&decade=1970" });

    expect(await screen.findByRole("heading", { level: 2, name: "The Godfather" })).toBeInTheDocument();
    expect(shownTitles()).toEqual(["The Godfather"]);
    expect(listMovies).toHaveBeenCalledWith("o", expect.any(AbortSignal));
  });
});

describe("a large catalogue", () => {
  // 60 movies: "Movie 01" (1961) ... "Movie 60" (2020).
  const many: Movie[] = Array.from({ length: 60 }, (_, index) => ({
    ...pulpFiction,
    movieId: index + 1,
    title: `Movie ${String(index + 1).padStart(2, "0")}`,
    releaseDate: `${1961 + index}-01-01`,
  }));

  test("renders one page of cards and adds more on demand", async () => {
    listMovies.mockResolvedValue(many);
    const { user } = renderApp(undefined, { route: "/movies" });
    await screen.findByRole("heading", { level: 2, name: "Movie 01" });

    expect(shownTitles()).toHaveLength(PAGE_SIZE);
    expect(screen.getByText("60 movies")).toBeInTheDocument();
    expect(screen.getByText(`Showing ${PAGE_SIZE} of 60`)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: `Show ${PAGE_SIZE} more` }));
    expect(shownTitles()).toHaveLength(PAGE_SIZE * 2);
    // Focus moves to the first card that was added.
    expect(document.activeElement).toHaveTextContent("Movie 25");

    await user.click(screen.getByRole("button", { name: "Show 12 more" }));
    expect(shownTitles()).toHaveLength(60);
    expect(screen.queryByRole("button", { name: /^Show \d+ more/ })).not.toBeInTheDocument();
    expect(document.activeElement).toHaveTextContent("Movie 49");
  });

  test("sorting and the decade filter apply to the whole catalogue, not the visible page", async () => {
    listMovies.mockResolvedValue(many);
    const { user } = renderApp(undefined, { route: "/movies?sort=date-desc" });
    await screen.findByRole("heading", { level: 2, name: "Movie 60" });

    // The newest movie is far beyond the first page of the default order.
    expect(shownTitles()[0]).toBe("Movie 60");

    await user.click(screen.getByRole("combobox", { name: "Decade" }));
    await user.click(screen.getByRole("option", { name: "2010s" }));

    expect(shownTitles()).toEqual(["Movie 59", "Movie 58", "Movie 57", "Movie 56", "Movie 55", "Movie 54", "Movie 53", "Movie 52", "Movie 51", "Movie 50"]);
    expect(screen.getByText("10 movies found")).toBeInTheDocument();
  });

  test("changing the view starts again from the first page", async () => {
    listMovies.mockResolvedValue(many);
    const { user } = renderApp(undefined, { route: "/movies" });
    await screen.findByRole("heading", { level: 2, name: "Movie 01" });
    await user.click(screen.getByRole("button", { name: `Show ${PAGE_SIZE} more` }));
    expect(shownTitles()).toHaveLength(PAGE_SIZE * 2);

    await user.click(screen.getByRole("combobox", { name: "Sort by" }));
    await user.click(screen.getByRole("option", { name: "Title, Z to A" }));

    expect(shownTitles()).toHaveLength(PAGE_SIZE);
    expect(shownTitles()[0]).toBe("Movie 60");
  });

  test("posters are lazy-loaded", async () => {
    renderApp(undefined, { route: "/movies" });
    const card = (await screen.findByRole("link", { name: /Inception/ })).closest("article")!;

    expect(card.querySelector("img")).toHaveAttribute("loading", "lazy");
  });
});

describe("admin-only controls", () => {
  test.each([
    ["an anonymous visitor", null],
    ["a regular user", regularUser],
  ])("%s sees no add, edit or delete controls", async (_, user) => {
    renderApp(undefined, { route: "/movies", user });
    await screen.findByRole("heading", { level: 2, name: "Inception" });

    expect(screen.queryByRole("button", { name: /Add movie/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Edit / })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Delete / })).not.toBeInTheDocument();
  });

  test("an administrator sees them", async () => {
    renderApp(undefined, { route: "/movies", user: adminUser });
    await screen.findByRole("heading", { level: 2, name: "Inception" });

    expect(screen.getByRole("button", { name: /Add movie/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit Inception" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete Inception" })).toBeInTheDocument();
  });

  test("they disappear when the session ends", async () => {
    const { store } = renderApp(undefined, { route: "/movies", user: adminUser });
    await screen.findByRole("button", { name: "Edit Inception" });

    const { sessionExpired } = await import("../store/authSlice");
    store.dispatch(sessionExpired());

    await waitFor(() => expect(screen.queryByRole("button", { name: "Edit Inception" })).not.toBeInTheDocument());
    expect(await screen.findByText(/Your session has expired/)).toBeInTheDocument();
  });

  test("deleting asks for confirmation; cancelling deletes nothing", async () => {
    const { user } = renderApp(undefined, { route: "/movies", user: adminUser });
    await user.click(await screen.findByRole("button", { name: "Delete Inception" }));

    const dialog = await screen.findByRole("alertdialog", { name: "Delete “Inception”?" });
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(api.deleteMovie).not.toHaveBeenCalled();
  });

  test("confirming deletes the movie, reloads the list and says so", async () => {
    vi.mocked(api.deleteMovie).mockResolvedValue(undefined);
    const { user } = renderApp(undefined, { route: "/movies", user: adminUser });
    await user.click(await screen.findByRole("button", { name: "Delete Inception" }));
    listMovies.mockResolvedValue([godfather, pulpFiction]);

    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete movie" }));

    expect(await screen.findByText("“Inception” was deleted.")).toBeInTheDocument();
    expect(api.deleteMovie).toHaveBeenCalledExactlyOnceWith(1);
    await waitFor(() => expect(shownTitles()).toEqual(["The Godfather", "Pulp Fiction"]));
  });

  test("a failed delete keeps the movie and shows the reason", async () => {
    vi.mocked(api.deleteMovie).mockRejectedValue(new ApiError(403, "Administrator rights required"));
    const { user } = renderApp(undefined, { route: "/movies", user: adminUser });
    await user.click(await screen.findByRole("button", { name: "Delete Inception" }));

    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete movie" }));

    expect(await screen.findByText(/could not be deleted. Administrator rights required/)).toBeInTheDocument();
    // The dialog stays open so the admin can try again or cancel; the movie is still behind it.
    expect(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete movie" })).toBeEnabled();
    expect(screen.getByRole("heading", { level: 2, name: "Inception", hidden: true })).toBeInTheDocument();
  });
});

describe("watchlist toggle on cards", () => {
  test("is not offered to anonymous visitors", async () => {
    renderApp(undefined, { route: "/movies" });
    await screen.findByRole("heading", { level: 2, name: "Inception" });

    expect(screen.queryByRole("button", { name: /watchlist/ })).not.toBeInTheDocument();
  });

  test("a logged-in user can add and remove a movie", async () => {
    const { user } = renderApp(undefined, { route: "/movies", user: regularUser });

    const add = await screen.findByRole("button", { name: "Add Inception to your watchlist" });
    expect(add).toHaveAttribute("aria-pressed", "false");
    await user.click(add);

    const remove = screen.getByRole("button", { name: "Remove Inception from your watchlist" });
    expect(remove).toHaveAttribute("aria-pressed", "true");
    expect(JSON.parse(window.localStorage.getItem(`cf.watchlist.${regularUser.id}`) ?? "[]")).toEqual([1]);

    await user.click(remove);
    expect(screen.getByRole("button", { name: "Add Inception to your watchlist" })).toBeInTheDocument();
  });
});
