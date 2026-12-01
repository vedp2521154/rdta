export const DESKTOP_NAV_QUERY = "(min-width: 1081px)";

/** Section matching respects path boundaries; the home route is exact only. */
export function isNavigationSection(pathname: string, href: string) {
  return pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
}

export function isActivitySection(pathname: string) {
  return isNavigationSection(pathname, "/events") || isNavigationSection(pathname, "/notices");
}
