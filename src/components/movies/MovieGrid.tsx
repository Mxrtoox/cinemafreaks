import Box from "@mui/material/Box";
import Skeleton from "@mui/material/Skeleton";
import type { SxProps, Theme } from "@mui/material/styles";
import type { ReactNode } from "react";
import type { Movie } from "../../api";

const gridSx = {
  listStyle: "none",
  p: 0,
  m: 0,
  display: "grid",
  // Two columns on a 360px phone, then as many 170px+ columns as fit.
  gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(auto-fill, minmax(170px, 1fr))" },
  columnGap: { xs: 2, sm: 3 },
  rowGap: { xs: 3, sm: 4 },
} satisfies SxProps<Theme>;

interface MovieGridProps {
  movies: readonly Movie[];
  renderMovie: (movie: Movie) => ReactNode;
  /** Dims the grid while newer results are on their way. */
  busy?: boolean;
  label: string;
}

export default function MovieGrid({ movies, renderMovie, busy = false, label }: MovieGridProps) {
  return (
    <Box
      component="ul"
      aria-label={label}
      aria-busy={busy}
      sx={[gridSx, { opacity: busy ? 0.55 : 1, transition: "opacity 150ms ease" }]}
    >
      {movies.map((movie) => (
        <Box component="li" key={movie.movieId} sx={{ minWidth: 0 }}>
          {renderMovie(movie)}
        </Box>
      ))}
    </Box>
  );
}

/** The grid's shape while the first page of movies loads. */
export function MovieGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <Box role="status" aria-label="Loading movies">
      <Box aria-hidden sx={gridSx}>
        {Array.from({ length: count }, (_, index) => (
          <Box key={index}>
            <Skeleton variant="rounded" sx={{ aspectRatio: "2 / 3", height: "auto", borderRadius: 2, mb: 1.25 }} />
            <Skeleton width="80%" />
            <Skeleton width="55%" />
          </Box>
        ))}
      </Box>
    </Box>
  );
}
