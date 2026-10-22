import { validateSupabasePublicConfig } from "./config-validation.ts";

export function getSupabasePublicConfig() {
  // Keep literal env accesses: Next.js substitutes these in browser bundles.
  const result = validateSupabasePublicConfig(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
  return result.status === "ready" ? result.config : null;
}

export function isSupabaseConfigured() {
  return getSupabasePublicConfig() !== null;
}
