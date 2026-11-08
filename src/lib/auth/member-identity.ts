import "server-only";

import { getSupabaseServerClient } from "@/lib/supabase/server";

/** Return only the verified identifier required for access checks. */
export async function getMemberIdentity(): Promise<{ userId: string } | null> {
  const client = await getSupabaseServerClient();
  if (!client) return null;

  const { data: claimsData, error: claimsError } = await client.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (claimsError || typeof userId !== "string") return null;

  const { data, error } = await client.auth.getUser();
  if (error || !data.user || data.user.id !== userId) return null;
  return { userId };
}
