import { redirect } from "next/navigation";
import { requireStaffCapability } from "@/lib/auth/staff-context";

export default async function LegacyClubAdminRoute() {
  await requireStaffCapability("content:draft");
  redirect("/admin/clubs");
}
