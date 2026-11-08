import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActivityUnavailable, EventDetail } from "@/components/public/activities";
import { Breadcrumb, PageMain } from "@/components/public/public-page";
import { getPublicEvent } from "@/lib/data/public/activities";
import { getSiteOrigin } from "@/lib/auth/return-path";
import { isPublicIndexingEnabled } from "@/lib/seo/metadata";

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
  return <PageMain><Breadcrumb current={result.status === "found" ? result.item.title : "Event"} />{result.status === "unavailable" ? <ActivityUnavailable kind="event" retryHref={`/events/${encodeURIComponent(slug)}`} /> : <EventDetail event={result.item} now={result.now} />}</PageMain>;
}
