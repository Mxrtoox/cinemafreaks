import type { AxiosInstance } from "axios";
import type { Credentials, Movie, MovieInput, Registration } from "./types";

interface TokenResponse {
  access_token: string;
}

/** The API's endpoints as typed functions over the given client. */
export function createApi(http: AxiosInstance) {
  return {
    /** Resolves with the access token. */
    login: (credentials: Credentials) =>
      http.post<TokenResponse>("/auth/login", credentials).then((res) => res.data.access_token),

    /** Creates the account and resolves with an access token for it. */
    register: (registration: Registration) =>
      http.post<TokenResponse>("/auth/register", registration).then((res) => res.data.access_token),

    /** `q` filters by title or director on the server. */
    listMovies: (q?: string, signal?: AbortSignal) =>
      http
        .get<{ movies: Movie[] }>("/movies", { params: q ? { q } : undefined, signal })
        .then((res) => res.data.movies),

    getMovie: (id: number, signal?: AbortSignal) =>
      http.get<{ movie: Movie }>(`/movies/${id}`, { signal }).then((res) => res.data.movie),

    createMovie: (movie: MovieInput) =>
      http.post<{ movie: Movie }>("/movies", movie).then((res) => res.data.movie),

    updateMovie: (id: number, movie: MovieInput) =>
      http.put<{ movie: Movie }>(`/movies/${id}`, movie).then((res) => res.data.movie),

    /** The server answers 204 with no body. */
    deleteMovie: (id: number) => http.delete<void>(`/movies/${id}`).then(() => undefined),
  };
}

export type Api = ReturnType<typeof createApi>;
