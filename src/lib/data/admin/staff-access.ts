import "server-only";

import { z } from "zod";
import { getSupabaseServerClient } from "@/lib/supabase/server";

const StaffAccessListSchema = z.array(z.object({
  user_id: z.string().uuid(),
  display_name: z.string().min(1).max(120),
  role: z.enum(["editor", "admin"]),
  is_active: z.boolean(),
  provisioned_at: z.string(),
  revoked_at: z.string().nullable(),
}));

export type ManagedStaffAccess = z.infer<typeof StaffAccessListSchema>[number];

type RpcClient = {
  rpc(name: string, args?: Record<string, never>): Promise<{ data: unknown; error: { message?: string } | null }>;
};

export async function listStaffAccess(): Promise<ManagedStaffAccess[]> {
  const client = await getSupabaseServerClient();
  if (!client) throw new Error("staff_access_unavailable");
  const { data, error } = await (client as unknown as RpcClient).rpc("admin_list_staff_access", {});
  if (error) throw new Error("staff_access_unavailable");
  const parsed = StaffAccessListSchema.safeParse(data);
  if (!parsed.success) throw new Error("staff_access_invalid_response");
  return parsed.data;
}
