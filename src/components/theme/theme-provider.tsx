"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { serializeThemeCookie, type ThemePreference } from "@/lib/theme/preference";

const ThemeContext = createContext<{
  theme: ThemePreference;
  setTheme: (theme: ThemePreference) => void;
} | null>(null);

export function ThemeProvider({
  children,
  initialTheme,
}: Readonly<{ children: ReactNode; initialTheme: ThemePreference }>) {
  const [theme, setThemeState] = useState(initialTheme);
  const setTheme = useCallback((nextTheme: ThemePreference) => {
    setThemeState(nextTheme);
    document.documentElement.dataset.theme = nextTheme;

    document.cookie = serializeThemeCookie(nextTheme, window.location.protocol === "https:");
  }, []);
  const context = useMemo(() => ({ theme, setTheme }), [theme, setTheme]);

  return <ThemeContext.Provider value={context}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme must be used within ThemeProvider");
  return value;
}
