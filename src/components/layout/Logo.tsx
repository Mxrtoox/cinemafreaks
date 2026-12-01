import Box from "@mui/material/Box";

/** The app's mark: a frame of film with a play triangle. Decorative; label the link around it. */
export default function Logo({ size = 32 }: { size?: number }) {
  return (
    <Box
      component="svg"
      viewBox="0 0 64 64"
      aria-hidden
      focusable="false"
      sx={{ width: size, height: size, flexShrink: 0, display: "block" }}
    >
      <Box component="rect" x="6" y="12" width="52" height="40" rx="8" sx={{ fill: (theme) => theme.palette.primary.main }} />
      <Box component="g" sx={{ fill: (theme) => theme.palette.primary.contrastText }}>
        <rect x="11" y="18" width="5" height="5" rx="1.2" />
        <rect x="11" y="29.5" width="5" height="5" rx="1.2" />
        <rect x="11" y="41" width="5" height="5" rx="1.2" />
        <rect x="48" y="18" width="5" height="5" rx="1.2" />
        <rect x="48" y="29.5" width="5" height="5" rx="1.2" />
        <rect x="48" y="41" width="5" height="5" rx="1.2" />
        <path d="M26.5 22.5v19l15-9.5z" />
      </Box>
    </Box>
  );
}
