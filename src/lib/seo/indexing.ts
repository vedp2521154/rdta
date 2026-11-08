/** Search indexing stays off until the association signs off on launch content. */
export function isPublicIndexingEnabled(env: Readonly<Record<string, string | undefined>> = process.env): boolean {
  return env.NODE_ENV === "production" && env.SITE_INDEXING_ENABLED === "true";
}
