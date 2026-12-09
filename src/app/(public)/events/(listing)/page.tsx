import type { Metadata } from "next";
import { EventList } from "@/components/public/activities";
import { Breadcrumb, ContentState, PageMain } from "@/components/public/public-page";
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
  return <PageMain wide>
    <Breadcrumb current="Events" />
    <header className="events-hero">
      <div className="events-hero__copy">
        <p className="eyebrow">Ranchi District Taekwondo Association <span aria-hidden="true">/</span> Calendar</p>
        <h1>Events that bring us together.</h1>
        <p>Follow competitions, training camps and association events across Ranchi and Jharkhand. Find confirmed dates, venues and the latest event updates here.</p>
      </div>
      <aside aria-label="Event calendar summary" className="events-hero__panel">
        <span aria-hidden="true" className="events-hero__stamp">RDTA</span>
        <p className="events-hero__panel-label">{result.status === "available" ? "In this view" : "Official calendar"}</p>
        {result.status === "available" ? <>
          <p className="events-hero__count">{String(result.totalCount).padStart(2, "0")}</p>
          <p className="events-hero__panel-copy">{filters.group} event{result.totalCount === 1 ? "" : "s"}</p>
        </> : <p className="events-hero__panel-copy">Ranchi <span aria-hidden="true">·</span> Jharkhand</p>}
        <span aria-hidden="true" className="events-hero__belt"><i /><i /></span>
      </aside>
    </header>
    <div className="module-content">{result.status === "unavailable" ? <ContentState kind="unavailable" title="Events are temporarily unavailable"><p>Please try again shortly. You can also browse club information or check notices.</p><a className="text-link" href={`/events?group=${filters.group}&page=${filters.page}`}>Retry loading events</a></ContentState> : <EventList items={result.items} totalCount={result.totalCount} group={filters.group} page={result.page} malformed={filters.malformed} now={result.now} recentPast={history?.status === "available" ? history.items : []} />}</div>
  </PageMain>;
}
