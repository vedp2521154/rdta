import "server-only";

import { getAuthenticatedConvexServerClient } from "@/lib/convex/server";
import { api } from "../../../convex/_generated/api";

/** Return only the verified identifier required for access checks. */
export async function getMemberIdentity(): Promise<{ userId: string } | null> {
  const client = await getAuthenticatedConvexServerClient();
  if (!client) return null;
  try {
    const access = await client.query(api.staff.myAccess, {});
    return access && access.accountType === "visitor" && access.isActive ? { userId: access.userId } : null;
  } catch { return null; }
}
