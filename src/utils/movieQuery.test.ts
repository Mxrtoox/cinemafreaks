import { describe, expect, test } from "vitest";
import type { Movie } from "../api";
import { decadesOf, filterByDecade, parseDecade, parseSort, sortMovies } from "./movieQuery";
import { posterGradient, posterInitials } from "./poster";

const movie = (movieId: number, title: string, releaseDate: string): Movie => ({
  movieId,
  title,
  releaseDate,
  director: "",
  imdbLink: "",
  imgSrc: "",
  desc: "",
});

const movies = [
  movie(1, "Inception", "2010-07-23"),
  movie(2, "The Godfather", "1972-03-24"),
  movie(3, "Pulp Fiction", "1994-10-14"),
  movie(4, "The Shawshank Redemption", "1994-10-14"),
  movie(5, "alien", "1979-05-25"),
];
const titles = (list: readonly Movie[]) => list.map((m) => m.title);

describe("sortMovies", () => {
  test("by title ignores case and a leading article", () => {
    expect(titles(sortMovies(movies, "title-asc"))).toEqual([
      "alien",
      "The Godfather",
      "Inception",
      "Pulp Fiction",
      "The Shawshank Redemption",
    ]);
    expect(titles(sortMovies(movies, "title-desc"))[0]).toBe("The Shawshank Redemption");
  });

  test("by release date, both directions, ties by title", () => {
    expect(titles(sortMovies(movies, "date-desc"))).toEqual([
      "Inception",
      "Pulp Fiction",
      "The Shawshank Redemption",
      "alien",
      "The Godfather",
    ]);
    expect(titles(sortMovies(movies, "date-asc"))).toEqual([
      "The Godfather",
      "alien",
      "Pulp Fiction",
      "The Shawshank Redemption",
      "Inception",
    ]);
  });

  test("does not modify its input", () => {
    const before = titles(movies);
    sortMovies(movies, "date-asc");
    expect(titles(movies)).toEqual(before);
  });
});

describe("decades", () => {
  test("decadesOf lists the decades present, newest first", () => {
    expect(decadesOf(movies)).toEqual([2010, 1990, 1970]);
  });

  test("filterByDecade", () => {
    expect(titles(filterByDecade(movies, 1990))).toEqual(["Pulp Fiction", "The Shawshank Redemption"]);
    expect(filterByDecade(movies, null)).toBe(movies);
    expect(filterByDecade(movies, 1950)).toEqual([]);
  });
});

test("query string values are parsed defensively", () => {
  expect(parseSort("date-desc")).toBe("date-desc");
  expect(parseSort("sideways")).toBe("title-asc");
  expect(parseSort(null)).toBe("title-asc");
  expect(parseDecade("1990")).toBe(1990);
  expect(parseDecade("1994")).toBeNull();
  expect(parseDecade("90s")).toBeNull();
  expect(parseDecade(null)).toBeNull();
});

describe("generated posters", () => {
  test("initials skip a leading article and stop at two", () => {
    expect(posterInitials("The Dark Knight")).toBe("DK");
    expect(posterInitials("Inception")).toBe("I");
    expect(posterInitials("the godfather")).toBe("G");
    expect(posterInitials("A")).toBe("A");
    expect(posterInitials("  ")).toBe("?");
    expect(posterInitials("(500) Days of Summer")).toBe("5D");
  });

  test("the gradient is stable per title and differs between titles", () => {
    expect(posterGradient("Pulp Fiction")).toBe(posterGradient(" pulp fiction "));
    expect(posterGradient("Pulp Fiction")).not.toBe(posterGradient("The Matrix"));
    expect(posterGradient("Pulp Fiction")).toMatch(/^linear-gradient\(/);
  });
});
