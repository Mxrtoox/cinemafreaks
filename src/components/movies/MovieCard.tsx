import DeleteOutlineRounded from "@mui/icons-material/DeleteOutlineRounded";
import EditRounded from "@mui/icons-material/EditRounded";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { Link } from "react-router";
import type { Movie } from "../../api";
import { yearOf } from "../../utils/dates";
import MoviePoster from "./MoviePoster";
import WatchlistButton from "./WatchlistButton";

interface MovieCardProps {
  movie: Movie;
  /** Heading level of the title, to fit the page's outline. */
  headingLevel?: "h2" | "h3";
  /** Shows edit and delete controls. Pass only for administrators. */
  admin?: { edit: (movie: Movie) => void; remove: (movie: Movie) => void };
}

/** A poster with title, year and director, linking to the movie's page. */
export default function MovieCard({ movie, headingLevel = "h2", admin }: MovieCardProps) {
  const year = yearOf(movie.releaseDate);

  return (
    <Box component="article" sx={{ position: "relative", minWidth: 0 }}>
      <Box
        component={Link}
        to={`/movies/${movie.movieId}`}
        sx={{
          display: "block",
          color: "inherit",
          textDecoration: "none",
          borderRadius: 2,
          "& .poster": { transition: "transform 180ms ease, box-shadow 180ms ease" },
          "&:hover .poster, &:focus-visible .poster": { transform: "translateY(-4px)" },
          "&:hover .title": { color: "primary.main" },
        }}
      >
        {/* The heading right below names the movie; announcing the poster too would say it twice. */}
        <MoviePoster title={movie.title} src={movie.imgSrc} decorative sx={{ mb: 1.25 }} />
        <Typography
          className="title"
          component={headingLevel}
          sx={{
            fontWeight: 700,
            lineHeight: 1.3,
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
            overflowWrap: "anywhere",
            transition: "color 120ms ease",
          }}
        >
          {movie.title}
        </Typography>
        <Typography variant="body2" color="text.secondary" noWrap>
          {year !== null ? `${year} · ` : ""}
          {movie.director}
        </Typography>
      </Box>
      {/* Next to the link rather than inside it: a button in a link is not valid, nor usable by keyboard. */}
      <Box sx={{ position: "absolute", top: 8, right: 8 }}>
        <WatchlistButton movie={movie} variant="icon" />
      </Box>
      {admin ? (
        <Box sx={{ display: "flex", gap: 0.5, mt: 0.5, ml: -1 }}>
          <Tooltip title="Edit">
            <IconButton size="small" aria-label={`Edit ${movie.title}`} onClick={() => admin.edit(movie)}>
              <EditRounded fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete">
            <IconButton size="small" aria-label={`Delete ${movie.title}`} onClick={() => admin.remove(movie)}>
              <DeleteOutlineRounded fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      ) : null}
    </Box>
  );
}
