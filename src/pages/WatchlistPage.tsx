import BookmarkBorderRounded from "@mui/icons-material/BookmarkBorderRounded";
import CloudOffRounded from "@mui/icons-material/CloudOffRounded";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { useMemo } from "react";
import { Link } from "react-router";
import { api } from "../api";
import MovieCard from "../components/movies/MovieCard";
import MovieGrid, { MovieGridSkeleton } from "../components/movies/MovieGrid";
import StatusMessage from "../components/StatusMessage";
import { useAsync } from "../hooks/useAsync";
import { pageTitle } from "../utils/forms";
import { useWatchlist } from "../watchlist/useWatchlist";

export default function WatchlistPage() {
  const { ids } = useWatchlist();
  const { data, error, loading, reload } = useAsync("movies", (signal) => api.listMovies(undefined, signal));

  // Most recently added first. Ids of movies that have since been deleted simply find nothing.
  const movies = useMemo(() => {
    const byId = new Map((data ?? []).map((movie) => [movie.movieId, movie]));
    return [...ids].reverse().flatMap((id) => byId.get(id) ?? []);
  }, [data, ids]);

  const empty = (
    <StatusMessage
      icon={<BookmarkBorderRounded />}
      title="Nothing on your watchlist yet"
      actions={
        <Button component={Link} to="/movies" variant="contained">
          Browse movies
        </Button>
      }
    >
      Use the bookmark on any movie to save it for later. The list is kept in this browser.
    </StatusMessage>
  );

  let content;
  if (ids.length === 0) {
    content = empty;
  } else if (error) {
    content = (
      <StatusMessage
        role="alert"
        icon={<CloudOffRounded />}
        title="Your watchlist could not be loaded"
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
    content = <MovieGridSkeleton count={Math.min(ids.length, 8)} />;
  } else if (movies.length === 0) {
    content = empty;
  } else {
    content = (
      <>
        <Typography role="status" variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {movies.length} {movies.length === 1 ? "movie" : "movies"} to watch
        </Typography>
        <MovieGrid movies={movies} label="Your watchlist" renderMovie={(movie) => <MovieCard movie={movie} />} />
      </>
    );
  }

  return (
    <>
      <title>{pageTitle("Watchlist")}</title>
      <Typography variant="overline" color="primary">
        Saved for later
      </Typography>
      <Typography variant="h2" component="h1" sx={{ mb: 3 }}>
        Your watchlist
      </Typography>
      {content}
    </>
  );
}
