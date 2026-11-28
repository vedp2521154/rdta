import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClubDetails } from "@/components/public/club-directory";
import { PageIntro, PageMain } from "@/components/public/public-page";
import { getPublicClubDetail } from "@/lib/data/public/clubs";
import { getPublishedPhoto } from "@/lib/data/public/media";
import { publicMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

type ClubRouteParams = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: ClubRouteParams }): Promise<Metadata> {
  const { slug } = await params;
  const result = await getPublicClubDetail(slug);
  if (result.status === "found") {
    const club = result.club;
    const description = club.description
      ? `${club.description.slice(0, 145)}${club.description.length > 145 ? "…" : ""}`
      : `Training location and public contact details for ${club.name}${club.locality ? ` in ${club.locality}` : " in Ranchi"}.`;
    return publicMetadata(`/clubs/${club.slug}`, club.name, description);
  }
  return { title: "Club details", robots: { index: false, follow: true } };
}

export default async function ClubDetailPage({ params }: { params: ClubRouteParams }) {
  const { slug } = await params;
  const result = await getPublicClubDetail(slug);
  if (result.status === "missing") notFound();
  if (result.status === "unavailable") {
    return (
      <PageMain>
        <PageIntro eyebrow="Club information · Ranchi" title="Club details aren’t available right now" description="The club record could not be loaded. Please try again shortly." />
        <div className="action-row">
          <Link className="text-link" href={`/clubs/${encodeURIComponent(slug)}?retry=1`}>Try again <span aria-hidden="true">↻</span></Link>
          <Link className="text-link" href="/clubs">Return to the club directory <span aria-hidden="true">→</span></Link>
        </div>
      </PageMain>
    );
  }
  const cover = await getPublishedPhoto(result.club.coverMediaId);
  return <ClubDetails club={result.club} cover={cover} />;
}
