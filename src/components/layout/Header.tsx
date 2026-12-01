import DarkModeRounded from "@mui/icons-material/DarkModeRounded";
import LightModeRounded from "@mui/icons-material/LightModeRounded";
import LogoutRounded from "@mui/icons-material/LogoutRounded";
import AppBar from "@mui/material/AppBar";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Chip from "@mui/material/Chip";
import Container from "@mui/material/Container";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import { alpha } from "@mui/material/styles";
import Toolbar from "@mui/material/Toolbar";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { useId, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import type { User } from "../../api";
import { displayName } from "../../auth/session";
import { loggedOut } from "../../store/authSlice";
import { useAppDispatch, useUser } from "../../store/hooks";
import { notify } from "../../store/notificationsSlice";
import { useColorMode } from "../../theme/ColorModeProvider";
import { returnPath } from "../RouteGuards";
import Logo from "./Logo";

interface NavItem {
  to: string;
  label: string;
  /** Only shown to logged-in users. */
  private?: boolean;
}

const NAV: NavItem[] = [
  { to: "/movies", label: "Movies" },
  { to: "/watchlist", label: "Watchlist", private: true },
];

function ColorModeToggle() {
  const { mode, toggle } = useColorMode();
  const label = mode === "dark" ? "Switch to the light theme" : "Switch to the dark theme";
  return (
    <Tooltip title={label}>
      <IconButton onClick={toggle} aria-label={label} color="inherit">
        {mode === "dark" ? <LightModeRounded /> : <DarkModeRounded />}
      </IconButton>
    </Tooltip>
  );
}

function UserMenu({ user }: { user: User }) {
  const dispatch = useAppDispatch();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const menuId = useId();
  const name = displayName(user);
  const initials = (user.firstName.charAt(0) + user.lastName.charAt(0) || user.username.charAt(0)).toUpperCase();

  const logOut = () => {
    setAnchor(null);
    dispatch(loggedOut());
    dispatch(notify("You are logged out. See you at the next screening."));
  };

  return (
    <>
      <Tooltip title="Account">
        <ButtonBase
          onClick={(event) => setAnchor(event.currentTarget)}
          aria-label={`Account menu, logged in as ${name}`}
          aria-haspopup="menu"
          aria-controls={anchor ? menuId : undefined}
          aria-expanded={anchor ? "true" : undefined}
          sx={{ borderRadius: 999, p: 0.5, pr: { xs: 0.5, sm: 1.5 }, gap: 1, "&:hover": { bgcolor: "action.hover" } }}
        >
          <Avatar sx={{ width: 34, height: 34, fontSize: "0.875rem", fontWeight: 700, bgcolor: "primary.main", color: "primary.contrastText" }}>
            {initials}
          </Avatar>
          <Typography component="span" variant="body2" noWrap sx={{ display: { xs: "none", sm: "block" }, fontWeight: 500, maxWidth: 160 }}>
            {user.firstName || user.username}
          </Typography>
        </ButtonBase>
      </Tooltip>
      <Menu
        id={menuId}
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { minWidth: 230, mt: 1 } } }}
      >
        <Box sx={{ px: 2, pt: 0.5, pb: 1.5 }}>
          <Typography variant="caption" color="text.secondary">
            Logged in as
          </Typography>
          <Typography sx={{ fontWeight: 700, lineHeight: 1.3 }}>{name}</Typography>
          <Typography variant="body2" color="text.secondary">
            @{user.username}
          </Typography>
          {user.isAdmin ? <Chip label="Administrator" size="small" color="primary" variant="outlined" sx={{ mt: 1 }} /> : null}
        </Box>
        <Divider />
        <MenuItem onClick={logOut} sx={{ mt: 1 }}>
          <ListItemIcon>
            <LogoutRounded fontSize="small" />
          </ListItemIcon>
          Log out
        </MenuItem>
      </Menu>
    </>
  );
}

export default function Header() {
  const user = useUser();
  const location = useLocation();
  // After logging in, come back to the page the visitor was on. On the auth
  // pages themselves, keep whatever destination they were opened with.
  const onAuthPage = location.pathname === "/login" || location.pathname === "/register";
  const from = onAuthPage ? returnPath(location.state) : location.pathname + location.search;

  return (
    <AppBar
      position="sticky"
      color="transparent"
      elevation={0}
      sx={(theme) => ({
        bgcolor: alpha(theme.palette.background.default, 0.82),
        backdropFilter: "saturate(1.4) blur(14px)",
        borderBottom: 1,
        borderColor: "divider",
        color: "text.primary",
      })}
    >
      <Container maxWidth="lg">
        <Toolbar disableGutters sx={{ gap: { xs: 0.5, sm: 1 }, minHeight: { xs: 60, sm: 68 } }}>
          <Box
            component={Link}
            to="/"
            aria-label="Cinema Freaks, home"
            sx={{ display: "flex", alignItems: "center", gap: 1.25, color: "inherit", textDecoration: "none", borderRadius: 1, mr: { xs: 0.5, sm: 2 } }}
          >
            <Logo />
            <Typography
              component="span"
              sx={{ display: { xs: "none", sm: "block" }, fontWeight: 900, letterSpacing: "0.14em", fontSize: "0.95rem", whiteSpace: "nowrap" }}
            >
              CINEMA FREAKS
            </Typography>
          </Box>

          <Box component="nav" aria-label="Main" sx={{ display: "flex", gap: 0.25 }}>
            {NAV.filter((item) => !item.private || user).map((item) => (
              <Button
                key={item.to}
                component={NavLink}
                to={item.to}
                color="inherit"
                sx={{
                  px: 1.25,
                  minWidth: 0,
                  color: "text.secondary",
                  "&.active": { color: "primary.main" },
                }}
              >
                {item.label}
              </Button>
            ))}
          </Box>

          <Box sx={{ flexGrow: 1 }} />

          <ColorModeToggle />
          {user ? (
            <UserMenu user={user} />
          ) : (
            <>
              <Button component={Link} to="/login" state={{ from }} color="inherit" sx={{ whiteSpace: "nowrap" }}>
                Log in
              </Button>
              <Button component={Link} to="/register" state={{ from }} variant="contained" sx={{ display: { xs: "none", sm: "inline-flex" }, whiteSpace: "nowrap" }}>
                Sign up
              </Button>
            </>
          )}
        </Toolbar>
      </Container>
    </AppBar>
  );
}
