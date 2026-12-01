import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import { alpha } from "@mui/material/styles";
import Typography from "@mui/material/Typography";
import { useMemo } from "react";
import { Link } from "react-router";
import { api, type Movie } from "../api";
import MovieCard from "../components/movies/MovieCard";
import MoviePoster from "../components/movies/MoviePoster";
import { useAsync, type AsyncState } from "../hooks/useAsync";
import { useUser } from "../store/hooks";
import { pageTitle } from "../utils/forms";

/** How many of the most recently added movies the landing page shows. */
const LATEST_COUNT = 6;

const stripSx = {
  listStyle: "none",
  p: 0,
  m: 0,
  display: "grid",
  gap: { xs: 2, sm: 3 },
  // A swipeable strip on small screens, a full row from md up.
  gridAutoFlow: { xs: "column", md: "row" },
  gridAutoColumns: { xs: "42%", sm: "190px" },
  gridTemplateColumns: { md: `repeat(${LATEST_COUNT}, minmax(0, 1fr))` },
  overflowX: { xs: "auto", md: "visible" },
  scrollSnapType: "x proximity",
  // Room for the hover lift and the focus ring inside the scroll container.
  pt: 1,
  pb: 1.5,
  px: 0.5,
  mx: -0.5,
  "& > li": { scrollSnapAlign: "start", minWidth: 0 },
} as const;

/** Three posters fanned out beside the headline. Purely decorative. */
function HeroPosters({ movies }: { movies: readonly Movie[] }) {
  // Real posters make the better picture; fill up with generated ones, newest first.
  const picks = [...movies]
    .sort((a, b) => Number(b.imgSrc !== "") - Number(a.imgSrc !== "") || b.movieId - a.movieId)
    .slice(0, 3);
  const layout = [
    { rotate: "-9deg", x: "-58%", y: "6%", z: 1 },
    { rotate: "8deg", x: "58%", y: "8%", z: 1 },
    { rotate: "0deg", x: "0%", y: "0%", z: 2 },
  ];

  return (
    <Box aria-hidden sx={{ display: { xs: "none", md: "block" }, position: "relative", height: 380 }}>
      {picks.map((movie, index) => {
        const place = layout[(index + layout.length - 1) % layout.length];
        return (
          <Box
            key={movie.movieId}
            sx={{
              position: "absolute",
              top: 16,
              left: "50%",
              width: 210,
              ml: "-105px",
              zIndex: place.z,
              transform: `translate(${place.x}, ${place.y}) rotate(${place.rotate})`,
            }}
          >
            <MoviePoster title={movie.title} src={movie.imgSrc} decorative eager />
          </Box>
        );
      })}
    </Box>
  );
}

function LatestMovies({ movies, state }: { movies: readonly Movie[]; state: AsyncState<Movie[]> }) {
  let content;
  if (state.error) {
    content = (
      <Alert
        severity="error"
        action={
          <Button color="inherit" size="small" onClick={state.reload} disabled={state.loading}>
            Try again
          </Button>
        }
      >
        The latest movies could not be loaded. {state.error.message}
      </Alert>
    );
  } else if (!state.data) {
    content = (
      <Box role="status" aria-label="Loading the latest movies">
        <Box aria-hidden sx={stripSx} component="ul">
          {Array.from({ length: LATEST_COUNT }, (_, index) => (
            <li key={index}>
              <Skeleton variant="rounded" sx={{ aspectRatio: "2 / 3", height: "auto", borderRadius: 2, mb: 1.25 }} />
              <Skeleton width="80%" />
              <Skeleton width="55%" />
            </li>
          ))}
        </Box>
      </Box>
    );
  } else if (movies.length === 0) {
    content = <Typography color="text.secondary">The catalogue is empty for now. Check back after the next screening.</Typography>;
  } else {
    content = (
      <Box component="ul" sx={stripSx} aria-labelledby="latest-title">
        {movies.map((movie) => (
          <li key={movie.movieId}>
            <MovieCard movie={movie} headingLevel="h3" />
          </li>
        ))}
      </Box>
    );
  }

  return (
    <Box component="section" aria-labelledby="latest-title" sx={{ mt: { xs: 5, md: 8 } }}>
      <Box sx={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 2, mb: 2 }}>
        <Box>
          <Typography variant="overline" color="primary">
            Fresh on the shelf
          </Typography>
          <Typography variant="h2" id="latest-title">
            Latest additions
          </Typography>
        </Box>
        <Button component={Link} to="/movies" endIcon={<ArrowForwardRounded />} sx={{ flexShrink: 0 }}>
          See all
        </Button>
      </Box>
      {content}
    </Box>
  );
}

export default function HomePage() {
  const user = useUser();
  const state = useAsync("movies", (signal) => api.listMovies(undefined, signal));
  // Ids only ever grow, so the highest ids are the newest entries.
  const latest = useMemo(() => [...(state.data ?? [])].sort((a, b) => b.movieId - a.movieId).slice(0, LATEST_COUNT), [state.data]);

  return (
    <>
      <title>{pageTitle()}</title>
      <Box
        component="section"
        aria-labelledby="hero-title"
        sx={(theme) => ({
          position: "relative",
          overflow: "hidden",
          borderRadius: { xs: 4, md: 6 },
          border: 1,
          borderColor: "divider",
          px: { xs: 3, sm: 5, md: 8 },
          py: { xs: 5, sm: 7, md: 9 },
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1.1fr) minmax(0, 0.9fr)" },
          alignItems: "center",
          gap: 4,
          backgroundColor: "background.paper",
          backgroundImage: [
            `radial-gradient(ellipse 70% 90% at 100% 0%, ${alpha(theme.palette.primary.main, 0.26)}, transparent 60%)`,
            `radial-gradient(ellipse 60% 70% at 0% 100%, ${alpha(theme.palette.secondary.main, 0.2)}, transparent 60%)`,
          ].join(", "),
        })}
      >
        <Box>
          <Typography variant="overline" color="primary">
            A pocket cinematheque
          </Typography>
          <Typography variant="h1" id="hero-title" sx={{ mt: 1 }}>
            Films worth staying up for.
          </Typography>
          <Typography variant="subtitle1" component="p" color="text.secondary" sx={{ mt: 2.5, maxWidth: "34em" }}>
            Cinema Freaks is a small, hand-kept catalogue of the films we keep coming back to. Browse it, search it,
            and keep a watchlist for the next free evening.
          </Typography>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5, mt: 4 }}>
            <Button component={Link} to="/movies" variant="contained" size="large" endIcon={<ArrowForwardRounded />}>
              Browse the catalogue
            </Button>
            {user ? (
              <Button component={Link} to="/watchlist" variant="outlined" size="large" color="inherit">
                Your watchlist
              </Button>
            ) : (
              <Button component={Link} to="/register" variant="outlined" size="large" color="inherit">
                Create an account
              </Button>
            )}
          </Box>
        </Box>
        <HeroPosters movies={state.data ?? []} />
      </Box>

      <LatestMovies movies={latest} state={state} />
    </>
  );
}
