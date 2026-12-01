export interface Movie {
  movieId: number;
  title: string;
  /** ISO calendar date, `YYYY-MM-DD`. */
  releaseDate: string;
  director: string;
  /** `""` or an http(s) URL. */
  imdbLink: string;
  /** `""` (no poster), a root-relative path, or an http(s) URL. */
  imgSrc: string;
  desc: string;
}

export type MovieInput = Omit<Movie, "movieId">;

/** The user as described by the claims of the API's access token. */
export interface User {
  id: number;
  username: string;
  firstName: string;
  lastName: string;
  isAdmin: boolean;
}

export interface Credentials {
  username: string;
  password: string;
}

export interface Registration extends Credentials {
  firstName: string;
  lastName: string;
}
