import ArrowBackRounded from "@mui/icons-material/ArrowBackRounded";
import DeleteOutlineRounded from "@mui/icons-material/DeleteOutlineRounded";
import EditRounded from "@mui/icons-material/EditRounded";
import CloudOffRounded from "@mui/icons-material/CloudOffRounded";
import OpenInNewRounded from "@mui/icons-material/OpenInNewRounded";
import VideocamOffRounded from "@mui/icons-material/VideocamOffRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import Typography from "@mui/material/Typography";
import type { ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { api, type Movie } from "../api";
import MoviePoster from "../components/movies/MoviePoster";
import { useMovieAdmin, type MovieAdmin } from "../components/movies/useMovieAdmin";
import WatchlistButton from "../components/movies/WatchlistButton";
import StatusMessage from "../components/StatusMessage";
import { useAsync } from "../hooks/useAsync";
import { formatDate, yearOf } from "../utils/dates";
import { pageTitle } from "../utils/forms";
import { isHttpUrl } from "../utils/validation";

const layoutSx = {
  display: "grid",
  gridTemplateColumns: { xs: "1fr", sm: "220px minmax(0, 1fr)", md: "320px minmax(0, 1fr)" },
  gap: { xs: 3, sm: 4, md: 7 },
  alignItems: "start",
} as const;

const posterSx = { maxWidth: { xs: 240, sm: "none" }, mx: { xs: "auto", sm: 0 } } as const;

function BackLink() {
  return (
    <Button component={Link} to="/movies" startIcon={<ArrowBackRounded />} color="inherit" sx={{ mb: 3, ml: -1, color: "text.secondary" }}>
      All movies
    </Button>
  );
}

function MovieNotFound() {
  return (
    <>
      <title>{pageTitle("Movie not found")}</title>
      <StatusMessage
        headingLevel="h1"
        icon={<VideocamOffRounded />}
        title="That movie is not in the catalogue"
        actions={
          <Button component={Link} to="/movies" variant="contained">
            Browse all movies
          </Button>
        }
      >
        It may have been removed, or the link may be wrong.
      </StatusMessage>
    </>
  );
}

function DetailsSkeleton() {
  return (
    <Box role="status" aria-label="Loading the movie">
      <Box aria-hidden sx={layoutSx}>
        <Skeleton variant="rounded" sx={[{ aspectRatio: "2 / 3", height: "auto", width: "100%", borderRadius: 2 }, posterSx]} />
        <Box>
          <Skeleton width={80} />
          <Skeleton sx={{ fontSize: "3rem", maxWidth: 420 }} />
          <Skeleton width="45%" sx={{ mt: 2 }} />
          <Skeleton width="35%" />
          <Skeleton sx={{ mt: 3 }} />
          <Skeleton />
          <Skeleton width="70%" />
        </Box>
      </Box>
    </Box>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box>
      <Typography component="dt" variant="overline" color="text.secondary" sx={{ display: "block", lineHeight: 1.4 }}>
        {label}
      </Typography>
      <Typography component="dd" sx={{ m: 0, fontWeight: 500 }}>
        {children}
      </Typography>
    </Box>
  );
}

function MovieDetails({ movie, admin }: { movie: Movie; admin: MovieAdmin }) {
  const year = yearOf(movie.releaseDate);

  return (
    <Box component="article" sx={layoutSx}>
      <MoviePoster title={movie.title} src={movie.imgSrc} eager sx={posterSx} />
      <Box sx={{ minWidth: 0 }}>
        {year !== null ? (
          <Typography variant="overline" color="primary">
            {year}
          </Typography>
        ) : null}
        <Typography variant="h1" sx={{ fontSize: "clamp(2rem, 1.4rem + 2.6vw, 3.25rem)", overflowWrap: "anywhere" }}>
          {movie.title}
        </Typography>

        <Box component="dl" sx={{ display: "flex", flexWrap: "wrap", columnGap: 6, rowGap: 2, mt: 3, mb: 0 }}>
          <Fact label="Directed by">{movie.director}</Fact>
          <Fact label="Released">
            <time dateTime={movie.releaseDate}>{formatDate(movie.releaseDate)}</time>
          </Fact>
        </Box>

        {movie.desc ? (
          <Typography sx={{ mt: 3, maxWidth: "62ch", whiteSpace: "pre-line", fontSize: "1.0625rem" }}>{movie.desc}</Typography>
        ) : (
          <Typography sx={{ mt: 3 }} color="text.secondary">
            No description yet.
          </Typography>
        )}

        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5, mt: 4 }}>
          <WatchlistButton movie={movie} variant="button" />
          {/* Only ever link out to http(s); the server validates this too. */}
          {isHttpUrl(movie.imdbLink) ? (
            <Button
              component="a"
              href={movie.imdbLink}
              target="_blank"
              rel="noopener noreferrer"
              variant="outlined"
              color="inherit"
              size="large"
              endIcon={<OpenInNewRounded />}
              aria-label={`${movie.title} on IMDb (opens in a new tab)`}
            >
              View on IMDb
            </Button>
          ) : null}
        </Box>

        {admin.isAdmin ? (
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 4, pt: 3, borderTop: 1, borderColor: "divider" }}>
            <Button startIcon={<EditRounded />} onClick={() => admin.edit(movie)}>
              Edit movie
            </Button>
            <Button startIcon={<DeleteOutlineRounded />} color="error" onClick={() => admin.remove(movie)}>
              Delete movie
            </Button>
          </Box>
        ) : null}
      </Box>
    </Box>
  );
}

function MovieDetailsLoader({ movieId }: { movieId: number }) {
  const navigate = useNavigate();
  const { data: movie, error, loading, reload } = useAsync(`movie:${movieId}`, (signal) => api.getMovie(movieId, signal));
  const admin = useMovieAdmin({ onSaved: reload, onDeleted: () => navigate("/movies", { replace: true }) });

  if (error?.status === 404) return <MovieNotFound />;

  let content;
  if (error) {
    content = (
      <StatusMessage
        role="alert"
        headingLevel="h1"
        icon={<CloudOffRounded />}
        title="The movie could not be loaded"
        actions={
          <Button variant="contained" onClick={reload} disabled={loading}>
            Try again
          </Button>
        }
      >
        {error.message}
      </StatusMessage>
    );
  } else if (!movie) {
    content = <DetailsSkeleton />;
  } else {
    content = <MovieDetails movie={movie} admin={admin} />;
  }

  return (
    <>
      <title>{pageTitle(movie && !error ? `${movie.title}${yearOf(movie.releaseDate) !== null ? ` (${yearOf(movie.releaseDate)})` : ""}` : "Movie")}</title>
      <BackLink />
      {content}
      {admin.dialogs}
    </>
  );
}

export default function MovieDetailsPage() {
  const { id = "" } = useParams();
  // The same rule as the server: digits only. Anything else cannot be a movie.
  const movieId = /^\d+$/.test(id) && Number.isSafeInteger(Number(id)) ? Number(id) : null;

  if (movieId === null) return <MovieNotFound />;
  // Keyed, so that going from one movie to another starts from a clean slate.
  return <MovieDetailsLoader key={movieId} movieId={movieId} />;
}
