import BookmarkBorderRounded from "@mui/icons-material/BookmarkBorderRounded";
import BookmarkRounded from "@mui/icons-material/BookmarkRounded";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import { Link, useLocation } from "react-router";
import type { Movie } from "../../api";
import { useWatchlist } from "../../watchlist/useWatchlist";

interface WatchlistButtonProps {
  movie: Movie;
  /** "icon" sits on a poster; "button" is the labelled version for the details page. */
  variant: "icon" | "button";
}

/**
 * Adds the movie to, or removes it from, the logged-in user's watchlist.
 * Logged out, the icon is not shown and the button invites to log in.
 */
export default function WatchlistButton({ movie, variant }: WatchlistButtonProps) {
  const watchlist = useWatchlist();
  const location = useLocation();
  const listed = watchlist.has(movie.movieId);

  if (!watchlist.enabled) {
    if (variant === "icon") return null;
    return (
      <Button
        component={Link}
        to="/login"
        state={{ from: location.pathname + location.search }}
        variant="contained"
        size="large"
        startIcon={<BookmarkBorderRounded />}
      >
        Log in to save
      </Button>
    );
  }

  const label = listed ? `Remove ${movie.title} from your watchlist` : `Add ${movie.title} to your watchlist`;
  const toggle = () => watchlist.toggle(movie.movieId);

  if (variant === "button") {
    return (
      <Button
        onClick={toggle}
        aria-pressed={listed}
        aria-label={label}
        variant={listed ? "outlined" : "contained"}
        size="large"
        startIcon={listed ? <BookmarkRounded /> : <BookmarkBorderRounded />}
      >
        {listed ? "On your watchlist" : "Add to watchlist"}
      </Button>
    );
  }

  return (
    <Tooltip title={listed ? "Remove from watchlist" : "Add to watchlist"}>
      <IconButton
        onClick={toggle}
        aria-pressed={listed}
        aria-label={label}
        size="small"
        sx={{
          // Posters can be any colour, so the button brings its own dark backdrop.
          color: listed ? "#f5b942" : "#fff",
          bgcolor: "rgba(11, 12, 16, 0.72)",
          backdropFilter: "blur(6px)",
          "&:hover": { bgcolor: "rgba(11, 12, 16, 0.9)" },
          "&.Mui-focusVisible": { outlineColor: "#fff" },
        }}
      >
        {listed ? <BookmarkRounded /> : <BookmarkBorderRounded />}
      </IconButton>
    </Tooltip>
  );
}
