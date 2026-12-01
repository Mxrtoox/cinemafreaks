import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { ReactNode } from "react";

interface StatusMessageProps {
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
  /** Buttons or links offering a way forward. */
  actions?: ReactNode;
  /** "alert" announces the message to assistive technology as soon as it appears. */
  role?: "alert" | "status";
  headingLevel?: "h1" | "h2";
}

/** A centred block for empty, error and not-found states. */
export default function StatusMessage({ icon, title, children, actions, role, headingLevel = "h2" }: StatusMessageProps) {
  return (
    <Box
      role={role}
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        textAlign: "center",
        gap: 1.5,
        py: { xs: 6, md: 9 },
        px: 2,
        maxWidth: 520,
        mx: "auto",
      }}
    >
      {icon ? (
        <Box aria-hidden sx={{ color: "primary.main", "& svg": { fontSize: 56, display: "block" } }}>
          {icon}
        </Box>
      ) : null}
      <Typography variant="h3" component={headingLevel}>
        {title}
      </Typography>
      {children ? (
        <Typography component="div" color="text.secondary">
          {children}
        </Typography>
      ) : null}
      {actions ? <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 1.5, mt: 1.5 }}>{actions}</Box> : null}
    </Box>
  );
}
