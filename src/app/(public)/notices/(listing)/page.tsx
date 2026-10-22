import type { Metadata } from "next";
import { NoticeList } from "@/components/public/activities";
import { Breadcrumb, ContentState, PageIntro, PageMain } from "@/components/public/public-page";
import { getPublicNoticeList } from "@/lib/data/public/activities";
import { normalizeNoticeFilters } from "@/lib/domain/events-notices";
import { publicMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";
export const metadata: Metadata = publicMetadata("/notices", "Notices", "Read current and archived approved notices from Ranchi District Taekwondo Association.");

export default async function NoticesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filters = normalizeNoticeFilters(await searchParams);
  const result = await getPublicNoticeList(filters.view, filters.page);
  return <PageMain wide><Breadcrumb current="Notices" /><PageIntro eyebrow="Notices · Association updates" title="Notices" description="Read approved public notices and check any dates or actions included in the published information." />
    <div className="module-content">{result.status === "unavailable" ? <ContentState kind="unavailable" title="Notices are temporarily unavailable"><p>Please try again shortly. You can also browse club information or check events.</p><a className="text-link" href={`/notices?view=${filters.view}&page=${filters.page}`}>Retry loading notices</a></ContentState> : <NoticeList items={result.items} totalCount={result.totalCount} view={filters.view} page={filters.page} malformed={filters.malformed} now={result.now} />}</div>
  </PageMain>;
}
