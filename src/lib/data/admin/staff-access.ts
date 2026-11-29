import "server-only";

import { z } from "zod";
import { getAuthenticatedConvexServerClient } from "@/lib/convex/server";
import { api } from "../../../../convex/_generated/api";

const StaffAccessListSchema = z.array(z.object({
  user_id: z.string().min(1).max(100),
  clerk_user_id: z.string().min(1).max(100).nullable(),
  display_name: z.string().min(1).max(120),
  role: z.enum(["editor", "admin"]),
  is_active: z.boolean(),
  provisioned_at: z.string(),
  revoked_at: z.string().nullable(),
}));

export type ManagedStaffAccess = z.infer<typeof StaffAccessListSchema>[number];

export async function listStaffAccess(): Promise<ManagedStaffAccess[]> {
  const convex = await getAuthenticatedConvexServerClient();
  if (convex) {
    const data = await convex.query(api.staff.listStaffAccess, {});
    const parsed = StaffAccessListSchema.safeParse(data.map((user) => ({
      user_id: user.userId,
      clerk_user_id: user.clerkUserId,
      display_name: user.displayName ?? "RDTA staff",
      role: user.role,
      is_active: user.isActive,
      provisioned_at: new Date(user.provisionedAt ?? 0).toISOString(),
      revoked_at: user.revokedAt === null ? null : new Date(user.revokedAt ?? 0).toISOString(),
    })));
    if (!parsed.success) throw new Error("staff_access_invalid_response");
    return parsed.data;
  }
  throw new Error("staff_access_unavailable");
}
