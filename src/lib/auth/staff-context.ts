import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { z } from "zod";
import { safeReturnPath } from "@/lib/auth/return-path";
import { roleCan, type StaffCapability } from "@/lib/auth/capabilities";
import { getSupabaseServerClient } from "@/lib/supabase/server";

const StaffAccessSchema = z.object({
  user_id: z.string().uuid(),
  display_name: z.string().min(1).max(120),
  role: z.enum(["editor", "admin"]),
  is_active: z.boolean(),
  provisioned_at: z.string(),
  revoked_at: z.string().nullable(),
});

export type StaffAccess = z.infer<typeof StaffAccessSchema>;

export type VerifiedIdentity = {
  userId: string;
  email: string | null;
  currentLevel: string;
  nextLevel: string;
};

export const getVerifiedIdentity = cache(async function getVerifiedIdentity(): Promise<VerifiedIdentity | null> {
  const client = await getSupabaseServerClient();
  if (!client) return null;

  const { data: claimsData, error: claimsError } = await client.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (claimsError || typeof userId !== "string") return null;

  const [{ data: userData, error: userError }, { data: assuranceData, error: assuranceError }] = await Promise.all([
    client.auth.getUser(),
    client.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);
  if (userError || !userData.user || userData.user.id !== userId || assuranceError) return null;

  return {
    userId,
    email: userData.user?.email ?? null,
    currentLevel: assuranceData?.currentLevel ?? "aal1",
    nextLevel: assuranceData?.nextLevel ?? "aal1",
  };
});

const getStaffAccessForIdentity = cache(async function getStaffAccessForIdentity(verifiedIdentity: VerifiedIdentity): Promise<StaffAccess | null> {
  const client = await getSupabaseServerClient();
  if (!client) return null;
  const { data, error } = await (client as unknown as RpcClient).rpc("get_my_staff_access", {});
  if (error || !Array.isArray(data) || data.length === 0) return null;

  const parsed = StaffAccessSchema.safeParse(data[0]);
  if (!parsed.success || parsed.data.user_id !== verifiedIdentity.userId) return null;
  return parsed.data;
});

export const getOwnStaffAccess = cache(async function getOwnStaffAccess(): Promise<StaffAccess | null> {
  const identity = await getVerifiedIdentity();
  return identity ? getStaffAccessForIdentity(identity) : null;
});

export async function requireStaffCapability(capability: StaffCapability) {
  const identity = await getVerifiedIdentity();
  if (!identity) redirect("/admin/login");
  if (identity.currentLevel !== "aal2") {
    redirect(`/admin/mfa?returnTo=${encodeURIComponent(safeReturnPath("/admin"))}`);
  }

  const staff = await getStaffAccessForIdentity(identity);
  if (!staff?.is_active) redirect("/admin/login?notice=access");
  if (!roleCan(staff.role, capability)) redirect("/admin/login?notice=access");

  return { identity, staff };
}

type RpcResult = { data: unknown; error: { message?: string } | null };
type RpcClient = { rpc(name: string, args?: Record<string, unknown>): Promise<RpcResult> };
