import type { Metadata } from "next";
import { EventList } from "@/components/public/activities";
import { Breadcrumb, ContentState, PageIntro, PageMain } from "@/components/public/public-page";
import { getPublicEventList } from "@/lib/data/public/activities";
import { normalizeEventFilters } from "@/lib/domain/events-notices";
import { publicMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";
export const metadata: Metadata = publicMetadata("/events", "Ranchi Taekwondo Events", "See upcoming and past taekwondo events in Ranchi, including confirmed dates, venues and updates from RDTA.");

export default async function EventsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filters = normalizeEventFilters(await searchParams);
  const result = await getPublicEventList(filters.group, filters.page);
  const history = result.status === "available" && result.totalCount === 0 && filters.group === "upcoming" && filters.page === 1
    ? await getPublicEventList("past", 1, 3)
    : null;
  return <PageMain wide><Breadcrumb current="Events" /><PageIntro eyebrow="Events · Ranchi" title="Events" description="Find approved event information, confirmed dates, registration details and updates." />
    <div className="module-content">{result.status === "unavailable" ? <ContentState kind="unavailable" title="Events are temporarily unavailable"><p>Please try again shortly. You can also browse club information or check notices.</p><a className="text-link" href={`/events?group=${filters.group}&page=${filters.page}`}>Retry loading events</a></ContentState> : <EventList items={result.items} totalCount={result.totalCount} group={filters.group} page={result.page} malformed={filters.malformed} now={result.now} recentPast={history?.status === "available" ? history.items : []} />}</div>
  </PageMain>;
}
