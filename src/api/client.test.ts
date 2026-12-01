import axios, { AxiosError, AxiosHeaders, type AxiosAdapter, type InternalAxiosRequestConfig } from "axios";
import { describe, expect, test, vi } from "vitest";
import { ApiError, createApiClient, isCanceled, toApiError } from "./client";
import { createApi } from "./endpoints";

/** An adapter answering every request the way axios' real adapters do. */
function respondWith(status: number, data?: unknown) {
  return vi.fn<AxiosAdapter>(async (config) => {
    const response = { data, status, statusText: "", headers: new AxiosHeaders(), config };
    if (status >= 400) {
      throw new AxiosError(`Request failed with status code ${status}`, "ERR_BAD_REQUEST", config, null, response);
    }
    return response;
  });
}

function setup(adapter: AxiosAdapter, token: string | null = null) {
  const onUnauthorized = vi.fn<(token: string) => void>();
  const http = createApiClient({
    baseURL: "http://api.test",
    getToken: () => token,
    onUnauthorized,
    adapter,
  });
  return { http, api: createApi(http), onUnauthorized };
}

function sentConfig(adapter: ReturnType<typeof respondWith>): InternalAxiosRequestConfig {
  return adapter.mock.calls[0][0];
}

describe("request", () => {
  test("attaches the bearer token when there is one", async () => {
    const adapter = respondWith(200, { movies: [] });
    await setup(adapter, "abc.def.ghi").api.listMovies();

    expect(sentConfig(adapter).headers.get("Authorization")).toBe("Bearer abc.def.ghi");
  });

  test("sends no Authorization header when logged out", async () => {
    const adapter = respondWith(200, { movies: [] });
    await setup(adapter).api.listMovies();

    expect(sentConfig(adapter).headers.has("Authorization")).toBe(false);
  });

  test("reads the token on every request, not once", async () => {
    const adapter = respondWith(200, { movies: [] });
    let token: string | null = null;
    const http = createApiClient({ baseURL: "http://api.test", getToken: () => token, onUnauthorized: () => {}, adapter });

    await http.get("/movies");
    token = "fresh";
    await http.get("/movies");

    expect(adapter.mock.calls[0][0].headers.has("Authorization")).toBe(false);
    expect(adapter.mock.calls[1][0].headers.get("Authorization")).toBe("Bearer fresh");
  });

  test("does not touch the global axios defaults", () => {
    setup(respondWith(200), "token");

    expect(axios.defaults.baseURL).toBeUndefined();
    expect(axios.defaults.headers.common.Authorization).toBeUndefined();
  });
});

describe("endpoints", () => {
  const movie = {
    title: "Heat",
    releaseDate: "1995-12-15",
    director: "Michael Mann",
    imdbLink: "",
    imgSrc: "",
    desc: "",
  };

  test("listMovies passes the search text as ?q= and unwraps the list", async () => {
    const adapter = respondWith(200, { movies: [{ movieId: 1, ...movie }] });
    const movies = await setup(adapter).api.listMovies("mann");

    expect(sentConfig(adapter)).toMatchObject({ method: "get", url: "/movies", params: { q: "mann" } });
    expect(movies).toEqual([{ movieId: 1, ...movie }]);
  });

  test("updateMovie PUTs to /movies/:id and unwraps the movie", async () => {
    const adapter = respondWith(200, { movie: { movieId: 7, ...movie } });
    const saved = await setup(adapter, "t").api.updateMovie(7, movie);

    expect(sentConfig(adapter)).toMatchObject({ method: "put", url: "/movies/7" });
    expect(JSON.parse(sentConfig(adapter).data as string)).toEqual(movie);
    expect(saved.movieId).toBe(7);
  });

  test("createMovie handles 201 and deleteMovie handles the empty 204", async () => {
    const created = await setup(respondWith(201, { movie: { movieId: 9, ...movie } }), "t").api.createMovie(movie);
    expect(created.movieId).toBe(9);

    const adapter = respondWith(204, "");
    await expect(setup(adapter, "t").api.deleteMovie(9)).resolves.toBeUndefined();
    expect(sentConfig(adapter)).toMatchObject({ method: "delete", url: "/movies/9" });
  });

  test("login resolves with the access token", async () => {
    const adapter = respondWith(200, { access_token: "jwt" });
    await expect(setup(adapter).api.login({ username: "test", password: "123" })).resolves.toBe("jwt");
    expect(sentConfig(adapter)).toMatchObject({ method: "post", url: "/auth/login" });
  });
});

describe("errors", () => {
  test("a server error becomes an ApiError with the server's status and message", async () => {
    const adapter = respondWith(400, { status: 400, message: "title is required; director is required" });
    const error = await setup(adapter, "t").api.createMovie({} as never).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 400, message: "title is required; director is required" });
  });

  test("an error without the JSON envelope still gets a status and a readable message", async () => {
    const error = await setup(respondWith(502, "<html>Bad gateway</html>")).api.listMovies().catch((e: unknown) => e);

    expect(error).toMatchObject({ status: 502, message: "The server answered with an error (502)." });
  });

  test("a network failure becomes an ApiError with status 0", async () => {
    const adapter: AxiosAdapter = async (config) => {
      throw new AxiosError("Network Error", "ERR_NETWORK", config);
    };
    const error = await setup(adapter).api.listMovies().catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 0, message: expect.stringContaining("Cannot reach the server") });
  });

  test("toApiError maps unknown values and passes ApiErrors through", () => {
    const original = new ApiError(404, "Movie not found");
    expect(toApiError(original)).toBe(original);
    expect(toApiError("boom")).toMatchObject({ status: 0 });
  });

  test("a cancelled request is not turned into an ApiError", async () => {
    const controller = new AbortController();
    const adapter: AxiosAdapter = (config) =>
      new Promise((_, reject) => {
        config.signal?.addEventListener?.("abort", () => reject(new axios.CanceledError("canceled", undefined, config)));
      });
    const pending = setup(adapter).api.listMovies(undefined, controller.signal).catch((e: unknown) => e);
    controller.abort();
    const error = await pending;

    expect(isCanceled(error)).toBe(true);
    expect(error).not.toBeInstanceOf(ApiError);
  });
});

describe("401 handling", () => {
  test("a 401 for an authenticated request reports the rejected token", async () => {
    const { api, onUnauthorized } = setup(respondWith(401, { status: 401, message: "Invalid or expired token" }), "old-token");
    const error = await api.deleteMovie(1).catch((e: unknown) => e);

    expect(error).toMatchObject({ status: 401, message: "Invalid or expired token" });
    expect(onUnauthorized).toHaveBeenCalledExactlyOnceWith("old-token");
  });

  test("a 401 for an anonymous request (wrong password) does not", async () => {
    const { api, onUnauthorized } = setup(respondWith(401, { status: 401, message: "Incorrect username or password" }));
    const error = await api.login({ username: "test", password: "nope" }).catch((e: unknown) => e);

    expect(error).toMatchObject({ status: 401, message: "Incorrect username or password" });
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  test("a 403 does not end the session", async () => {
    const { api, onUnauthorized } = setup(respondWith(403, { status: 403, message: "Administrator rights required" }), "user-token");
    await expect(api.deleteMovie(1)).rejects.toMatchObject({ status: 403 });
    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});
