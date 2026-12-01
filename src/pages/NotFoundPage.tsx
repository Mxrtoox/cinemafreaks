import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { Link, useLocation } from "react-router";
import StatusMessage from "../components/StatusMessage";
import { pageTitle } from "../utils/forms";

export default function NotFoundPage() {
  const { pathname } = useLocation();

  return (
    <>
      <title>{pageTitle("Page not found")}</title>
      <Typography
        aria-hidden
        sx={{
          textAlign: "center",
          fontWeight: 900,
          fontSize: "clamp(6rem, 28vw, 13rem)",
          lineHeight: 0.9,
          letterSpacing: "-0.05em",
          color: "transparent",
          WebkitTextStroke: (theme) => `2px ${theme.palette.primary.main}`,
          mt: { xs: 2, md: 4 },
          mb: { xs: -4, md: -6 },
        }}
      >
        404
      </Typography>
      <StatusMessage
        headingLevel="h1"
        title="This reel is missing"
        actions={
          <>
            <Button component={Link} to="/" variant="contained" size="large">
              Back to the lobby
            </Button>
            <Button component={Link} to="/movies" variant="outlined" size="large" color="inherit">
              Browse movies
            </Button>
          </>
        }
      >
        There is no page at{" "}
        <Box component="code" sx={{ wordBreak: "break-all", color: "text.primary" }}>
          {pathname}
        </Box>
        . The link may be old, or the address mistyped.
      </StatusMessage>
    </>
  );
}
