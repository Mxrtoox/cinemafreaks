import EmailRounded from "@mui/icons-material/EmailRounded";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";

const CREATED = 2026;
const YEAR = new Date().getFullYear();
const YEARS = YEAR > CREATED ? `${CREATED}–${YEAR}` : `${CREATED}`;

export default function Footer() {
  return (
    <Box component="footer" sx={{ borderTop: 1, borderColor: "divider", mt: { xs: 6, md: 10 } }}>
      <Container
        maxWidth="lg"
        sx={{
          py: 3,
          display: "flex",
          flexDirection: { xs: "column", sm: "row" },
          alignItems: { xs: "flex-start", sm: "center" },
          justifyContent: "space-between",
          gap: 1.5,
        }}
      >
        <Box>
          <Typography variant="body2">© {YEARS} Martin Smolyanski. All rights reserved.</Typography>
          <Typography variant="caption" color="text.secondary">
            No cookies and no tracking. Your login, theme and watchlist are kept in this browser only.
          </Typography>
        </Box>
        <Tooltip title="msmolyanski@icloud.com">
          <IconButton
            component="a"
            href="mailto:msmolyanski@icloud.com"
            aria-label="Email Martin Smolyanski"
            color="inherit"
            edge="start"
          >
            <EmailRounded />
          </IconButton>
        </Tooltip>
      </Container>
    </Box>
  );
}
