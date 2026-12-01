import { alpha, createTheme, type Theme } from "@mui/material/styles";

export type ColorMode = "dark" | "light";

/** Page background per mode; index.html paints the same colours before the app loads. */
export const PAGE_BACKGROUND: Record<ColorMode, string> = { dark: "#0b0c10", light: "#f7f4ee" };

const fontFamily = 'Roboto, "Helvetica Neue", Arial, sans-serif';

export function createAppTheme(mode: ColorMode): Theme {
  const dark = mode === "dark";
  // Marquee amber on the dark theme; a burgundy that keeps 7:1 contrast on the light one.
  const primary = dark ? "#f5b942" : "#a1203a";
  const ink = dark ? "#f4f1ea" : "#1c1917";

  return createTheme({
    palette: {
      mode,
      primary: { main: primary, contrastText: dark ? "#1a1205" : "#ffffff" },
      secondary: { main: dark ? "#ff7a70" : "#8a5300" },
      error: { main: dark ? "#ff7b72" : "#b3261e" },
      background: { default: PAGE_BACKGROUND[mode], paper: dark ? "#15171e" : "#ffffff" },
      text: {
        primary: ink,
        secondary: alpha(ink, dark ? 0.72 : 0.74),
        disabled: alpha(ink, 0.45),
      },
      divider: alpha(ink, dark ? 0.14 : 0.12),
    },
    shape: { borderRadius: 10 },
    typography: {
      fontFamily,
      h1: { fontWeight: 900, fontSize: "clamp(2.25rem, 1.4rem + 3.6vw, 4rem)", lineHeight: 1.05, letterSpacing: "-0.03em" },
      h2: { fontWeight: 900, fontSize: "clamp(1.6rem, 1.3rem + 1.4vw, 2.25rem)", lineHeight: 1.15, letterSpacing: "-0.02em" },
      h3: { fontWeight: 700, fontSize: "1.375rem", lineHeight: 1.25, letterSpacing: "-0.01em" },
      h4: { fontWeight: 700, fontSize: "1.125rem", lineHeight: 1.3 },
      subtitle1: { fontSize: "1.125rem", lineHeight: 1.55 },
      body1: { lineHeight: 1.65 },
      button: { fontWeight: 700, textTransform: "none", letterSpacing: "0.01em" },
      overline: { fontWeight: 700, letterSpacing: "0.18em", lineHeight: 1.6 },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          html: { colorScheme: mode },
          "#root": { minHeight: "100dvh", display: "flex", flexDirection: "column" },
          "a:focus-visible": { outline: `2px solid ${primary}`, outlineOffset: 2, borderRadius: 4 },
          "::selection": { backgroundColor: alpha(primary, 0.35) },
          "@media (prefers-reduced-motion: reduce)": {
            "*, *::before, *::after": {
              animationDuration: "0.01ms !important",
              animationIterationCount: "1 !important",
              transitionDuration: "0.01ms !important",
              scrollBehavior: "auto !important",
            },
          },
        },
      },
      MuiButtonBase: {
        styleOverrides: {
          root: {
            // MUI removes the browser outline and relies on a ripple; keep a ring that is always visible.
            "&.Mui-focusVisible": { outline: `2px solid ${primary}`, outlineOffset: 2 },
          },
        },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: { borderRadius: 999, paddingInline: 18 },
          sizeLarge: { paddingInline: 26, paddingBlock: 11, fontSize: "1rem" },
          contained: { "&.Mui-focusVisible": { outlineColor: ink } },
        },
      },
      MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
      MuiDialog: {
        styleOverrides: { paper: { border: `1px solid ${alpha(ink, 0.1)}` } },
      },
      MuiTooltip: { defaultProps: { arrow: true } },
      MuiLink: { defaultProps: { underline: "hover" }, styleOverrides: { root: { fontWeight: 500 } } },
    },
  });
}
