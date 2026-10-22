import type { Metadata } from "next";
import { ActivityEditorForm } from "@/components/admin/activity-editor-form";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { readPublicActivityForAdmin } from "@/lib/data/admin/activities";

export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Create notice draft",robots:{index:false,follow:false}};
export default async function NewNoticePage({searchParams}:{searchParams:Promise<{entityId?:string;result?:string}>}) {
  await requireStaffCapability("content:draft"); const params=await searchParams; let source:Awaited<ReturnType<typeof readPublicActivityForAdmin>>=null;
  if(params.entityId&&/^[0-9a-f-]{36}$/i.test(params.entityId)) source=await readPublicActivityForAdmin("notice",params.entityId);
  const p=source?.payload.kind==="notice"?source.payload:undefined;
  return <section className="editorial-page"><p className="eyebrow">Private notice revision</p><h1>{source?"Revise approved notice":"Create notice draft"}</h1><p className="intro-copy">The current public notice remains unchanged until an administrator publishes this revision.</p><ActivityEditorForm kind="notice" payload={p} entityId={source?params.entityId:undefined} publicVersion={source?.publicVersion} result={params.result}/></section>;
}
