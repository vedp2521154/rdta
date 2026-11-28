import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { z } from "zod";
import { roleCan, type StaffCapability } from "@/lib/auth/capabilities";
import { getAuthenticatedConvexServerClient } from "@/lib/convex/server";
import { api } from "../../../convex/_generated/api";

const StaffAccessSchema = z.object({
  user_id: z.string().min(1).max(100),
  display_name: z.string().min(1).max(120),
  role: z.enum(["editor", "admin"]),
  is_active: z.boolean(),
  provisioned_at: z.string(),
  revoked_at: z.string().nullable(),
});

export type StaffAccess = z.infer<typeof StaffAccessSchema>;

export type VerifiedIdentity = {
  userId: string;
  provider: "convex";
};

export const getVerifiedIdentity = cache(async function getVerifiedIdentity(): Promise<VerifiedIdentity | null> {
  const convexClient = await getAuthenticatedConvexServerClient();
  if (!convexClient) return null;
  try {
    const access = await convexClient.query(api.staff.myAccess, {});
    return access ? { userId: access.userId, provider: "convex" } : null;
  } catch { return null; }
});

const getStaffAccessForIdentity = cache(async function getStaffAccessForIdentity(verifiedIdentity: VerifiedIdentity): Promise<StaffAccess | null> {
  const client = await getAuthenticatedConvexServerClient();
  if (!client) return null;
  try {
    const data = await client.query(api.staff.myAccess, {});
    if (!data || data.userId !== verifiedIdentity.userId || !data.role) return null;
    const parsed = StaffAccessSchema.safeParse({ user_id: data.userId, display_name: data.displayName ?? "RDTA staff", role: data.role, is_active: data.isActive, provisioned_at: new Date(data.provisionedAt ?? 0).toISOString(), revoked_at: data.revokedAt === null ? null : new Date(data.revokedAt ?? 0).toISOString() });
    return parsed.success ? parsed.data : null;
  } catch { return null; }
});

export const getOwnStaffAccess = cache(async function getOwnStaffAccess(): Promise<StaffAccess | null> {
  const identity = await getVerifiedIdentity();
  return identity ? getStaffAccessForIdentity(identity) : null;
});

export async function requireStaffCapability(capability: StaffCapability) {
  const identity = await getVerifiedIdentity();
  if (!identity) redirect("/admin/login");

  const staff = await getStaffAccessForIdentity(identity);
  if (!staff?.is_active) redirect("/admin/login?notice=access");
  if (!roleCan(staff.role, capability)) redirect("/admin/login?notice=access");

  return { identity, staff };
}
