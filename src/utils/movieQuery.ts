import type { Movie } from "../api";
import { decadeOf } from "./dates";
import { sortableTitle } from "./poster";

export const SORT_OPTIONS = [
  { value: "title-asc", label: "Title, A to Z" },
  { value: "title-desc", label: "Title, Z to A" },
  { value: "date-desc", label: "Newest first" },
  { value: "date-asc", label: "Oldest first" },
] as const;

export type SortKey = (typeof SORT_OPTIONS)[number]["value"];
export const DEFAULT_SORT: SortKey = "title-asc";

/** Reads `?sort=`; anything unknown is the default. */
export function parseSort(value: string | null): SortKey {
  return SORT_OPTIONS.find((option) => option.value === value)?.value ?? DEFAULT_SORT;
}

/** Reads `?decade=` ("1990"); anything else is "all decades". */
export function parseDecade(value: string | null): number | null {
  return value && /^\d{3}0$/.test(value) ? Number(value) : null;
}

const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });
const byTitle = (a: Movie, b: Movie) => collator.compare(sortableTitle(a.title), sortableTitle(b.title));

/** Returns a sorted copy. Titles ignore a leading article; equal dates fall back to title. */
export function sortMovies(movies: readonly Movie[], sort: SortKey): Movie[] {
  const sorted = [...movies];
  switch (sort) {
    case "title-asc":
      return sorted.sort(byTitle);
    case "title-desc":
      return sorted.sort((a, b) => byTitle(b, a));
    // ISO dates sort correctly as plain strings.
    case "date-asc":
      return sorted.sort((a, b) => a.releaseDate.localeCompare(b.releaseDate) || byTitle(a, b));
    case "date-desc":
      return sorted.sort((a, b) => b.releaseDate.localeCompare(a.releaseDate) || byTitle(a, b));
  }
}

/** The decades that have at least one movie, newest first. */
export function decadesOf(movies: readonly Movie[]): number[] {
  const decades = new Set<number>();
  for (const movie of movies) {
    const decade = decadeOf(movie.releaseDate);
    if (decade !== null) decades.add(decade);
  }
  return [...decades].sort((a, b) => b - a);
}

export function filterByDecade(movies: readonly Movie[], decade: number | null): readonly Movie[] {
  return decade === null ? movies : movies.filter((movie) => decadeOf(movie.releaseDate) === decade);
}
