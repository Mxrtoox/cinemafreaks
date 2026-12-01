import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider } from "@mui/material/styles";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { createAppTheme, PAGE_BACKGROUND, type ColorMode } from "./theme";

/** localStorage key of the chosen mode; index.html reads the same key before the app loads. */
export const COLOR_MODE_KEY = "cf.color-mode";

interface ColorModeContextValue {
  mode: ColorMode;
  toggle: () => void;
}

const ColorModeContext = createContext<ColorModeContextValue>({ mode: "dark", toggle: () => {} });

/** The remembered choice; otherwise the system preference, with dark as the house default. */
export function initialColorMode(): ColorMode {
  try {
    const stored = window.localStorage.getItem(COLOR_MODE_KEY);
    if (stored === "dark" || stored === "light") return stored;
  } catch {
    // Storage is unavailable; fall through to the system preference.
  }
  return window.matchMedia?.("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

const themes = { dark: createAppTheme("dark"), light: createAppTheme("light") };

export function ColorModeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ColorMode>(initialColorMode);

  const toggle = useCallback(() => {
    setMode((current) => {
      const next = current === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem(COLOR_MODE_KEY, next);
      } catch {
        // The choice then only lasts until reload.
      }
      return next;
    });
  }, []);

  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", PAGE_BACKGROUND[mode]);
  }, [mode]);

  const value = useMemo(() => ({ mode, toggle }), [mode, toggle]);

  return (
    <ColorModeContext.Provider value={value}>
      <ThemeProvider theme={themes[mode]}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ColorModeContext.Provider>
  );
}

export function useColorMode(): ColorModeContextValue {
  return useContext(ColorModeContext);
}
