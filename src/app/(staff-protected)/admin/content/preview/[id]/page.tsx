import type { Metadata } from "next";
import Link from "next/link";
import { ClubDetails } from "@/components/public/club-directory";
import { getClubRevision } from "@/lib/data/admin/club-revisions";
import { getPublishedPhoto } from "@/lib/data/public/media";
import { clubContactActions, isClubVerificationOverdue } from "@/lib/domain/clubs";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Private content preview", robots: { index: false, follow: false } };

export default async function ClubRevisionPreview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let revision: Awaited<ReturnType<typeof getClubRevision>> | null = null;
  try {
    revision = await getClubRevision(id);
  } catch { revision = null; }
  if (!revision) return <section className="editorial-page"><p className="eyebrow">Private preview</p><h1>Preview unavailable</h1><p className="form-message" data-kind="error" role="alert">This private revision could not be loaded. It may not exist, or your verified staff session may have expired.</p><Link className="text-link" href="/admin/content">Return to editorial workflow</Link></section>;
  const payload = revision.payload;
  const cover = await getPublishedPhoto(payload.cover_media_id);
  return <ClubDetails privatePreview cover={cover} club={{
    slug: payload.slug, name: payload.name || "Untitled club", locality: revision.locality,
    address: payload.address, phoneE164: payload.phone_e164, whatsappE164: payload.whatsapp_e164,
    email: payload.email_public, directionsUrl: payload.directions_url, description: payload.description,
    joiningInstructions: payload.joining_instructions, schedule: payload.schedule, eligibility: payload.eligibility_text,
    coachSummary: payload.coach_summary, coverMediaId: payload.cover_media_id, state: payload.club_state, lastVerifiedOn: payload.last_verified_on,
    verificationOverdue: isClubVerificationOverdue(payload.last_verified_on),
    contacts: clubContactActions({ name: payload.name, phone_e164: payload.phone_e164, whatsapp_e164: payload.whatsapp_e164, email_public: payload.email_public, directions_url: payload.directions_url }),
    associationContact: null,
  }} />;
}
