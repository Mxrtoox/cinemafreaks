import AddRounded from "@mui/icons-material/AddRounded";
import ClearRounded from "@mui/icons-material/ClearRounded";
import CloudOffRounded from "@mui/icons-material/CloudOffRounded";
import MovieFilterRounded from "@mui/icons-material/MovieFilterRounded";
import SearchOffRounded from "@mui/icons-material/SearchOffRounded";
import SearchRounded from "@mui/icons-material/SearchRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { api } from "../api";
import MovieCard from "../components/movies/MovieCard";
import MovieGrid, { MovieGridSkeleton } from "../components/movies/MovieGrid";
import { useMovieAdmin } from "../components/movies/useMovieAdmin";
import StatusMessage from "../components/StatusMessage";
import { useAsync } from "../hooks/useAsync";
import { pageTitle } from "../utils/forms";
import { decadesOf, DEFAULT_SORT, filterByDecade, parseDecade, parseSort, SORT_OPTIONS, sortMovies } from "../utils/movieQuery";

/** How long typing must pause before the search is run and written to the URL. */
export const SEARCH_DEBOUNCE_MS = 300;
/** How many cards are rendered at first, and how many each "Show more" adds. */
export const PAGE_SIZE = 24;

export default function MoviesPage() {
  // The query string is the state of this page, which makes any view of it shareable.
  const [params, setParams] = useSearchParams();
  const query = (params.get("q") ?? "").trim();
  const sort = parseSort(params.get("sort"));
  const decade = parseDecade(params.get("decade"));

  const setParam = useCallback(
    (name: string, value: string | null) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (value) next.set(name, value);
          else next.delete(name);
          return next;
        },
        // Refining a search is one visit, not one history entry per keystroke.
        { replace: true },
      );
    },
    [setParams],
  );

  // The box shows what is being typed; the URL follows once typing pauses.
  const [text, setText] = useState(query);
  const [seenQuery, setSeenQuery] = useState(query);
  if (query !== seenQuery) {
    // The URL changed. Unless that was our own debounced write, it was a
    // navigation (back, a link), and the box has to follow.
    setSeenQuery(query);
    if (query !== text.trim()) setText(query);
  }
  useEffect(() => {
    const typed = text.trim();
    if (typed === query) return;
    const timer = window.setTimeout(() => setParam("q", typed || null), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [text, query, setParam]);

  const { data, error, loading, reload } = useAsync(`movies:${query}`, (signal) => api.listMovies(query || undefined, signal));

  // Whatever changed, the list on screen is stale; the current view is loaded again.
  const admin = useMovieAdmin({ onSaved: reload, onDeleted: reload });
  const cardAdmin = admin.isAdmin ? admin : undefined;

  const decades = useMemo(() => {
    const present = decadesOf(data ?? []);
    // Keep a decade from the URL selectable even when nothing matches it.
    return decade !== null && !present.includes(decade) ? [...present, decade].sort((a, b) => b - a) : present;
  }, [data, decade]);
  const movies = useMemo(() => sortMovies(filterByDecade(data ?? [], decade), sort), [data, decade, sort]);

  // Search, sorting and the decade filter work on the whole catalogue; only the
  // rendering is paged, so a large catalogue does not mean hundreds of cards at once.
  const view = `${query}|${sort}|${decade}`;
  const [paging, setPaging] = useState({ view, count: PAGE_SIZE });
  // A different view starts again from the first page.
  const visibleCount = paging.view === view ? paging.count : PAGE_SIZE;
  const visibleMovies = movies.slice(0, visibleCount);
  const remaining = movies.length - visibleMovies.length;

  // "Show more" hands focus to the first card it added, so keyboard users carry on
  // from there instead of from the button (which is gone after the last page).
  const resultsRef = useRef<HTMLDivElement>(null);
  const focusCard = useRef<number | null>(null);
  useEffect(() => {
    const index = focusCard.current;
    if (index === null) return;
    focusCard.current = null;
    resultsRef.current?.querySelectorAll("li")[index]?.querySelector("a")?.focus();
  }, [visibleCount]);
  const showMore = () => {
    focusCard.current = visibleCount;
    setPaging({ view, count: visibleCount + PAGE_SIZE });
  };

  const filtered = query !== "" || decade !== null;
  const clearFilters = () => {
    setText("");
    setParams(sort === DEFAULT_SORT ? {} : { sort }, { replace: true });
  };

  let content;
  if (error) {
    content = (
      <StatusMessage
        role="alert"
        icon={<CloudOffRounded />}
        title="The movies could not be loaded"
        actions={
          <Button variant="contained" onClick={reload} disabled={loading}>
            Try again
          </Button>
        }
      >
        {error.message}
      </StatusMessage>
    );
  } else if (!data) {
    content = <MovieGridSkeleton />;
  } else if (movies.length === 0 && filtered) {
    content = (
      <StatusMessage
        icon={<SearchOffRounded />}
        title="No movies match"
        actions={
          <Button variant="outlined" onClick={clearFilters}>
            Clear search and filters
          </Button>
        }
      >
        {query ? <>Nothing in the catalogue has “{query}” in its title or director{decade !== null ? ` in the ${decade}s` : ""}.</> : <>Nothing in the catalogue is from the {decade}s.</>}
      </StatusMessage>
    );
  } else if (movies.length === 0) {
    content = (
      <StatusMessage
        icon={<MovieFilterRounded />}
        title="The catalogue is empty"
        actions={
          admin.isAdmin ? (
            <Button variant="contained" startIcon={<AddRounded />} onClick={admin.add}>
              Add the first movie
            </Button>
          ) : undefined
        }
      >
        No movies have been added yet. {admin.isAdmin ? "" : "Check back after the next screening."}
      </StatusMessage>
    );
  } else {
    content = (
      <Box ref={resultsRef}>
        <MovieGrid movies={visibleMovies} busy={loading} label="Movies" renderMovie={(movie) => <MovieCard movie={movie} admin={cardAdmin} />} />
        {remaining > 0 ? (
          <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1.5, mt: 5 }}>
            <Typography variant="body2" color="text.secondary">
              Showing {visibleMovies.length} of {movies.length}
            </Typography>
            <Button variant="outlined" size="large" onClick={showMore}>
              Show {Math.min(PAGE_SIZE, remaining)} more
            </Button>
          </Box>
        ) : null}
      </Box>
    );
  }

  return (
    <>
      <title>{pageTitle(query ? `“${query}” in Movies` : "Movies")}</title>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: 2, mb: 3 }}>
        <Box>
          <Typography variant="overline" color="primary">
            The catalogue
          </Typography>
          <Typography variant="h2" component="h1">
            Movies
          </Typography>
        </Box>
        {admin.isAdmin ? (
          <Button variant="contained" startIcon={<AddRounded />} onClick={admin.add}>
            Add movie
          </Button>
        ) : null}
      </Box>

      <Box
        component="search"
        aria-label="Search and filter movies"
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "1fr 1fr", md: "minmax(0, 1fr) 200px 180px" },
          mb: 1.5,
        }}
      >
        <TextField
          label="Search"
          placeholder="Title or director"
          value={text}
          onChange={(event) => setText(event.target.value)}
          sx={{ gridColumn: { xs: "1 / -1", md: "auto" } }}
          slotProps={{
            htmlInput: { enterKeyHint: "search", autoCapitalize: "none", maxLength: 100 },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRounded />
                </InputAdornment>
              ),
              endAdornment: text ? (
                <InputAdornment position="end">
                  <IconButton aria-label="Clear search" title="Clear search" onClick={() => setText("")} edge="end">
                    <ClearRounded />
                  </IconButton>
                </InputAdornment>
              ) : null,
            },
          }}
        />
        <TextField select label="Sort by" value={sort} onChange={(event) => setParam("sort", event.target.value === DEFAULT_SORT ? null : event.target.value)}>
          {SORT_OPTIONS.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {option.label}
            </MenuItem>
          ))}
        </TextField>
        <TextField select label="Decade" value={decade === null ? "all" : String(decade)} onChange={(event) => setParam("decade", event.target.value === "all" ? null : event.target.value)}>
          <MenuItem value="all">All decades</MenuItem>
          {decades.map((value) => (
            <MenuItem key={value} value={String(value)}>
              {value}s
            </MenuItem>
          ))}
        </TextField>
      </Box>

      <Typography role="status" variant="body2" color="text.secondary" sx={{ minHeight: "1.5em", mb: 2 }}>
        {data && !error ? `${movies.length} ${movies.length === 1 ? "movie" : "movies"}${filtered ? " found" : ""}` : ""}
      </Typography>

      {content}
      {admin.dialogs}
    </>
  );
}
