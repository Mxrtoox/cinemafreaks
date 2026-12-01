import Box from "@mui/material/Box";
import type { SxProps, Theme } from "@mui/material/styles";
import { useState } from "react";
import { posterGradient, posterInitials } from "../../utils/poster";
import { isPosterSource } from "../../utils/validation";

interface MoviePosterProps {
  title: string;
  /** `""`, a root-relative path or an http(s) URL. Anything else is treated as "no poster". */
  src: string;
  /** Hide from assistive technology when the title is announced right next to it anyway. */
  decorative?: boolean;
  /** Load immediately instead of when scrolled near; for the one poster a page is about. */
  eager?: boolean;
  sx?: SxProps<Theme>;
}

/**
 * A 2:3 poster. Movies without an image, or whose image fails to load, get a
 * placeholder generated from the title: a gradient that is always the same for
 * that title, with its initials.
 */
export default function MoviePoster({ title, src, decorative = false, eager = false, sx }: MoviePosterProps) {
  // Remembering which source failed (rather than a flag) retries by itself when the source changes.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = src !== "" && isPosterSource(src) && src !== failedSrc;

  return (
    <Box
      sx={[
        {
          position: "relative",
          aspectRatio: "2 / 3",
          width: "100%",
          borderRadius: 2,
          overflow: "hidden",
          bgcolor: "action.hover",
          containerType: "inline-size",
          boxShadow: "0 1px 0 rgba(255, 255, 255, 0.06) inset, 0 10px 30px -12px rgba(0, 0, 0, 0.6)",
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {showImage ? (
        <Box
          component="img"
          src={src}
          alt={decorative ? "" : `Poster of ${title}`}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          // Posters may come from other sites; they do not need to know which page showed them.
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(src)}
          sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />
      ) : (
        <Box
          role={decorative ? undefined : "img"}
          aria-label={decorative ? undefined : `Placeholder poster for ${title}`}
          aria-hidden={decorative || undefined}
          data-testid="poster-placeholder"
          sx={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            p: "9cqw",
            color: "#fff",
            backgroundImage: `radial-gradient(120% 80% at 20% 0%, rgba(255, 255, 255, 0.18), transparent 60%), ${posterGradient(title)}`,
            userSelect: "none",
          }}
        >
          <Box aria-hidden sx={{ fontWeight: 900, fontSize: "40cqw", lineHeight: 0.9, letterSpacing: "-0.04em", opacity: 0.95 }}>
            {posterInitials(title)}
          </Box>
          <Box
            aria-hidden
            sx={{
              fontWeight: 700,
              fontSize: "max(8cqw, 0.7rem)",
              lineHeight: 1.2,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              overflowWrap: "anywhere",
              display: "-webkit-box",
              WebkitLineClamp: 3,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
              borderTop: "1px solid rgba(255, 255, 255, 0.45)",
              pt: "5cqw",
            }}
          >
            {title}
          </Box>
        </Box>
      )}
    </Box>
  );
}
