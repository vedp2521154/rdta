import "server-only";

import { createClient } from "@supabase/supabase-js";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import type { Database } from "@/types/database.types";

/** Isolated Auth Admin client. Never import this module into browser code. */
export function getSupabaseAuthAdminClient() {
  const config = getSupabasePublicConfig();
  const secretKey = process.env.SUPABASE_AUTH_ADMIN_KEY?.trim();
  const mediaSecretKey = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!config || !secretKey || secretKey === mediaSecretKey) return null;

  return createClient<Database>(config.url, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

export function isSupabaseAuthAdminConfigured() {
  const invitationKey = process.env.SUPABASE_AUTH_ADMIN_KEY?.trim();
  const mediaKey = process.env.SUPABASE_SECRET_KEY?.trim();
  return Boolean(invitationKey && invitationKey !== mediaKey);
}
