import type { Metadata } from "next";
import { ActivityEditorForm } from "@/components/admin/activity-editor-form";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { readPublicActivityForAdmin, listApprovedActivityMedia } from "@/lib/data/admin/activities";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title:"Create event draft", robots:{index:false,follow:false} };
export default async function NewEventPage({ searchParams }: { searchParams: Promise<{ entityId?: string; result?: string }> }) {
  await requireStaffCapability("content:draft"); const params = await searchParams;
  let source: Awaited<ReturnType<typeof readPublicActivityForAdmin>> = null;
  if (params.entityId && /^[0-9a-f-]{36}$/i.test(params.entityId)) source = await readPublicActivityForAdmin("event",params.entityId);
  const assets = await listApprovedActivityMedia();
  const payload = source?.payload.kind === "event" ? source.payload : undefined;
  return <section className="editorial-page"><p className="eyebrow">Private event revision</p><h1>{source ? "Revise approved event" : "Create event draft"}</h1><p className="intro-copy">The public event stays unchanged until the new submitted revision is reviewed and published.</p><ActivityEditorForm assets={assets} kind="event" payload={payload} entityId={source ? params.entityId : undefined} publicVersion={source?.publicVersion} result={params.result} /></section>;
}
