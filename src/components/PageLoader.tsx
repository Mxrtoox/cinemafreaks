import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";

/** Placeholder while a lazily loaded page or dialog arrives. */
export default function PageLoader() {
  return (
    <Box sx={{ display: "grid", placeItems: "center", minHeight: "40vh" }}>
      <CircularProgress aria-label="Loading" />
    </Box>
  );
}
