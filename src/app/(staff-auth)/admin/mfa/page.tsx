import { redirect } from "next/navigation";
import { safeReturnPath } from "@/lib/auth/return-path";

export default async function AdminMfaPage({ searchParams }: { searchParams: Promise<{ returnTo?: string }> }) {
  const { returnTo } = await searchParams;
  redirect(`/admin/login?returnTo=${encodeURIComponent(safeReturnPath(returnTo))}`);
}
