import "server-only";

import { createClient } from "@supabase/supabase-js";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import type { Database } from "@/types/database.types";

// Anonymous public reads are deliberately separate from cookie-bound staff clients.
export function getSupabasePublicClient() {
  const config = getSupabasePublicConfig();
  if (!config) return null;
  return createClient<Database>(config.url, config.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      // Public reads have a hard freshness bound and never inherit staff cookies.
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
    },
  });
}
