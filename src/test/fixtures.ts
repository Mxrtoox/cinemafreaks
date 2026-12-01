import type { Movie } from "../api";

export const inception: Movie = {
  movieId: 1,
  title: "Inception",
  releaseDate: "2010-07-23",
  director: "Christopher Nolan",
  imdbLink: "https://www.imdb.com/title/tt1375666/",
  imgSrc: "/assets/images/inception-poster.jpg",
  desc: "A thief who steals corporate secrets through dream-sharing technology.",
};

export const godfather: Movie = {
  movieId: 4,
  title: "The Godfather",
  releaseDate: "1972-03-24",
  director: "Francis Ford Coppola",
  imdbLink: "https://www.imdb.com/title/tt0068646/",
  imgSrc: "",
  desc: "The ageing patriarch of a crime dynasty hands control to his reluctant son.",
};

export const pulpFiction: Movie = {
  movieId: 5,
  title: "Pulp Fiction",
  releaseDate: "1994-10-14",
  director: "Quentin Tarantino",
  imdbLink: "",
  imgSrc: "",
  desc: "",
};

export const movies: Movie[] = [inception, godfather, pulpFiction];

/** A promise that settles only when the test says so. */
export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}
