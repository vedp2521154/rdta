import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActivityUnavailable, NoticeDetail } from "@/components/public/activities";
import { Breadcrumb, PageMain } from "@/components/public/public-page";
import { getPublicNotice } from "@/lib/data/public/activities";
import { getSiteOrigin } from "@/lib/auth/return-path";
import { isPublicIndexingEnabled } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params; const result = await getPublicNotice(slug);
  if (result.status !== "found") return { title: "Notice", robots: { index: false, follow: false } };
  const origin = getSiteOrigin();
  return { title: result.item.title, description: result.item.summary || `${result.item.category} · ${result.item.body.slice(0, 150)}`, alternates: origin ? { canonical: new URL(`/notices/${encodeURIComponent(result.item.slug)}`, origin).toString() } : undefined, robots: { index: isPublicIndexingEnabled(), follow: true } };
}
export default async function NoticeDetailPage({ params }: Props) {
  const { slug } = await params; const result = await getPublicNotice(slug);
  if (result.status === "missing") notFound();
  return <PageMain><Breadcrumb current={result.status === "found" ? result.item.title : "Notice"} />{result.status === "unavailable" ? <ActivityUnavailable kind="notice" retryHref={`/notices/${encodeURIComponent(slug)}`} /> : <NoticeDetail notice={result.item} now={result.now} />}</PageMain>;
}
