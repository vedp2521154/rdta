export type ThemePreference = "light" | "dark" | "system";

export function parseThemePreference(value: string | undefined): ThemePreference {
  return value === "light" || value === "dark" || value === "system" ? value : "system";
}

export function serializeThemeCookie(theme: ThemePreference, secure: boolean) {
  return `rdta-theme=${theme}; Path=/; Max-Age=31536000; SameSite=Lax${secure ? "; Secure" : ""}`;
}
