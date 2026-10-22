import { ActivityPreview } from "@/components/admin/activity-preview";
import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {ActivityNotFound,getActivityRevision} from "@/lib/data/admin/activities";
import {requireStaffCapability} from "@/lib/auth/staff-context";

export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Private notice preview",robots:{index:false,follow:false}};
export default async function NoticePreviewPage({params}:{params:Promise<{id:string}>}){
  await requireStaffCapability("content:draft"); const {id}=await params; let revision;
  try{revision=await getActivityRevision("notice",id);}catch(error){if(error instanceof ActivityNotFound) notFound(); throw error;}
  const n=revision.payload; if(n.kind!=="notice") notFound();
  return <article><p className="eyebrow">Private notice preview</p><ActivityPreview payload={n} /><p><a href={`/admin/notices/revisions/${id}`}>Return to editor</a></p></article>;
}
