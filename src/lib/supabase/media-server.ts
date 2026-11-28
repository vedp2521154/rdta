import "server-only";

import { createClient } from "@supabase/supabase-js";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import type { Database } from "@/types/database.types";

// The media server uses its own credential and does not inherit request cookies.
export function getSupabaseMediaClient() {
  const config = getSupabasePublicConfig();
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!config || !secretKey || secretKey === config.key || secretKey === process.env.SUPABASE_AUTH_ADMIN_KEY?.trim()) return null;

  return createClient<Database>(config.url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: {
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store", redirect: "error" }),
    },
  });
}
