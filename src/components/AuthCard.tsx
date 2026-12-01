import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import type { ReactNode } from "react";
import Logo from "./layout/Logo";

interface AuthCardProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  /** The line under the form, e.g. the link to the other auth page. */
  footer: ReactNode;
}

/** The shared frame of the login and register pages. */
export default function AuthCard({ title, subtitle, children, footer }: AuthCardProps) {
  return (
    <Box sx={{ maxWidth: 460, mx: "auto", py: { xs: 1, sm: 5 } }}>
      <Paper variant="outlined" sx={{ p: { xs: 2.5, sm: 4.5 }, borderRadius: 4 }}>
        <Logo size={40} />
        <Typography variant="h2" component="h1" sx={{ mt: 2 }}>
          {title}
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 0.5, mb: 3 }}>
          {subtitle}
        </Typography>
        {children}
      </Paper>
      <Typography sx={{ mt: 2.5, textAlign: "center" }} color="text.secondary">
        {footer}
      </Typography>
    </Box>
  );
}
