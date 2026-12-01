import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActivityUnavailable, EventDetail } from "@/components/public/activities";
import { Breadcrumb, PageMain } from "@/components/public/public-page";
import { getPublicEvent } from "@/lib/data/public/activities";
import { getPublishedPhoto } from "@/lib/data/public/media";
import { getSiteOrigin } from "@/lib/auth/return-path";
import { isPublicIndexingEnabled } from "@/lib/seo/metadata";

const bhagwanBirsa2026Slug = "4th-bhagwan-birsa-munda-open-national-taekwondo-championship-2026";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params; const result = await getPublicEvent(slug);
  if (result.status !== "found") return { title: "Event", robots: { index: false, follow: false } };
  const origin = getSiteOrigin();
  return { title: result.item.title, description: result.item.summary, alternates: origin ? { canonical: new URL(`/events/${encodeURIComponent(result.item.slug)}`, origin).toString() } : undefined, robots: { index: isPublicIndexingEnabled(), follow: true } };
}
export default async function EventDetailPage({ params }: Props) {
  const { slug } = await params; const result = await getPublicEvent(slug);
  if (result.status === "missing") notFound();
  if (result.status === "unavailable") {
    return <PageMain><Breadcrumb current="Event" /><ActivityUnavailable kind="event" retryHref={`/events/${encodeURIComponent(slug)}`} /></PageMain>;
  }
  const cover = await getPublishedPhoto(result.item.cover_media_id);
  const banner = !cover && slug === bhagwanBirsa2026Slug;
  return <PageMain><Breadcrumb current={result.item.title} /><EventDetail event={result.item} now={result.now} cover={cover} banner={banner} /></PageMain>;
}
