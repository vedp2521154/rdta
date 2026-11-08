export type ResourceAccessPolicy =
  | { level: "public" }
  | { level: "registered" }
  | { level: "specifically-authorized"; authorizedUserIds: readonly string[] };

export type AccessPrincipal = { userId: string } | null;

/**
 * Apply to a server-verified principal and server-read grants only. This helper
 * is an application check; protected tables must also enforce access in RLS.
 */
export function canAccessResource(policy: ResourceAccessPolicy, principal: AccessPrincipal): boolean {
  if (policy.level === "public") return true;
  if (!principal) return false;
  if (policy.level === "registered") return true;
  return policy.authorizedUserIds.includes(principal.userId);
}
