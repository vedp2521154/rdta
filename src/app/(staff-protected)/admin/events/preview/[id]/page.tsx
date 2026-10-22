import { ActivityPreview } from "@/components/admin/activity-preview";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActivityNotFound, getActivityRevision } from "@/lib/data/admin/activities";
import { requireStaffCapability } from "@/lib/auth/staff-context";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title:"Private event preview", robots:{index:false,follow:false} };
export default async function EventPreviewPage({ params }: { params: Promise<{id:string}> }) {
  await requireStaffCapability("content:draft"); const {id}=await params; let revision;
  try { revision=await getActivityRevision("event",id); } catch (error) { if (error instanceof ActivityNotFound) notFound(); throw error; }
  const e=revision.payload;
  if (e.kind !== "event") notFound();
  return <article><p className="eyebrow">Private event preview</p><ActivityPreview payload={e} /><p><a href={`/admin/events/revisions/${id}`}>Return to editor</a></p></article>;
}
