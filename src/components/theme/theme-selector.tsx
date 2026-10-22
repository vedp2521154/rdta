"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "@/components/theme/theme-provider";
import type { ThemePreference } from "@/lib/theme/preference";

const subscribe = () => () => {};
const clientReady = () => true;
const serverReady = () => false;

export function ThemeSelector() {
  const { theme, setTheme } = useTheme();
  // A native selection made before hydration cannot reach the persistence handler.
  const ready = useSyncExternalStore(subscribe, clientReady, serverReady);
  return (
    <label className="theme-control">
      <span>Appearance</span>
      <select
        aria-label="Color theme"
        className="theme-select"
        disabled={!ready}
        onChange={(event) => setTheme(event.currentTarget.value as ThemePreference)}
        value={theme}
      >
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  );
}
