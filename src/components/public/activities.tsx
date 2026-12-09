import Link from "next/link";
import { RegistrationAction } from "@/components/public/registration-action";
import { ActivityFreshness } from "@/components/public/activity-freshness";
import { PublishedPhotoFigure } from "@/components/public/published-photo";
import type { PublicEvent, PublicNotice } from "@/lib/data/public/activities";
import type { PublishedPhoto } from "@/lib/data/public/media";
import { eventStateLabel, isRegistrationOpen, noticeDeadlinePassed, noticeIsArchived } from "@/lib/data/public/activities";
import type { EventGroup, NoticeView } from "@/lib/domain/events-notices";
import { CONTENT_PAGE_SIZE } from "@/lib/domain/events-notices";
import { EventEnquiryPhoneLinks, RdtaEventPosterFigure, reportingDateFromText } from "@/components/public/rdta-event-poster";

const EVENT_GROUP_LABELS: Record<EventGroup, string> = { upcoming: "Upcoming", ongoing: "Ongoing", started: "Started", past: "Past", cancelled: "Cancelled", postponed: "Postponed" };
const fmtDate = (value: string | null, includeTime = false) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return null;
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", ...(includeTime ? { timeStyle: "short" as const } : {}) }).format(date);
};
const fmtDay = (value: string | null) => value ? fmtDate(`${value}T12:00:00+05:30`) : null;
function eventDateLabel(event: PublicEvent) {
  if (event.date_mode === "all_day") {
    const start = fmtDay(event.start_on); const end = fmtDay(event.end_on);
    return start && end ? (event.start_on === event.end_on ? start : `${start} – ${end}`) : "Date to be confirmed";
  }
  const start = fmtDate(event.starts_at, true);
  const end = fmtDate(event.ends_at, true);
  return start ? `${start}${end ? ` – ${end}` : ""} (India time)` : "Date to be confirmed";
}
function eventLocationLabel(event: PublicEvent) {
  const venue = event.venue.trim();
  const address = event.address?.trim();
  if (!address || venue.toLocaleLowerCase().includes(address.toLocaleLowerCase())) return venue;
  if (address.toLocaleLowerCase().includes(venue.toLocaleLowerCase())) return address;
  return `${venue} · ${address}`;
}
function paragraphs(body: string) {
  return body.split(/\n\s*\n/).map((line) => line.trim()).filter(Boolean).map((line, index) => <p key={index}>{line.split("\n").map((part, i) => <span key={i}>{i ? <br /> : null}{part}</span>)}</p>);
}
const localFixture = (...values: string[]) => values.some(value => /\b(sample|synthetic|fixture|local test data)\b/i.test(value));
function nextEventBoundary(event: PublicEvent, now: number) {
  const starts = event.date_mode === "timed" ? event.starts_at : event.start_on ? `${event.start_on}T00:00:00+05:30` : null;
  const ends = event.date_mode === "timed" ? event.ends_at : event.end_on ? `${new Date(Date.parse(`${event.end_on}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)}T00:00:00+05:30` : null;
  const values = [starts, ends, event.registration_deadline_at].filter((value): value is string => Boolean(value)).filter((value) => Date.parse(value) > now);
  return values.sort((a, b) => Date.parse(a) - Date.parse(b))[0] ?? null;
}

export function EventList({ items, totalCount, group, page, malformed, now, recentPast = [] }: { items: PublicEvent[]; totalCount: number; group: EventGroup; page: number; malformed: boolean; now:number; recentPast?: PublicEvent[] }) {
  const pageCount = Math.ceil(totalCount / CONTENT_PAGE_SIZE);
  return <div className="activity-listing">
    <ActivityFreshness refreshAt={items.map(event => nextEventBoundary(event,now)).filter((date):date is string => Boolean(date)).sort((a,b)=>Date.parse(a)-Date.parse(b))[0] ?? null} serverNow={now} />
    <section aria-label="Browse event listings" className="events-toolbar">
      <div className="events-toolbar__heading"><span aria-hidden="true">01</span><div><h2>Browse the calendar</h2><p>{totalCount ? `${totalCount} ${EVENT_GROUP_LABELS[group].toLowerCase()} event${totalCount === 1 ? "" : "s"}` : `No ${EVENT_GROUP_LABELS[group].toLowerCase()} events currently published`}</p></div></div>
      <nav className="activity-filters events-filters" aria-label="Filter events">{(Object.keys(EVENT_GROUP_LABELS) as EventGroup[]).map((key) => <Link key={key} aria-current={key === group ? "page" : undefined} className="filter-chip" href={`/events?group=${key}`}>{EVENT_GROUP_LABELS[key]}</Link>)}</nav>
    </section>
    {malformed && <p className="form-message" data-kind="warning" role="status">Invalid filter or page values were corrected. Showing {EVENT_GROUP_LABELS[group].toLowerCase()} events, page {page}.</p>}
    {group === "started" && <p>These events have started; their end time has not been confirmed.</p>}
    {!items.length ? <section className="content-state content-state--empty"><div>
      <h2>No {EVENT_GROUP_LABELS[group].toLowerCase()} events are published</h2>
      {recentPast.length ? <>
        <h3>Recent past events</h3>
        <ul>{recentPast.map((event) => <li key={event.id}><Link className="text-link" href={`/events/${event.slug}`}>{event.title}</Link> · {eventDateLabel(event)}</li>)}</ul>
        <Link className="text-link" href="/events?group=past">Browse all past events <span aria-hidden="true">→</span></Link>
      </> : <>
        <p>Approved event information will appear here when available.</p>
        <Link className="text-link" href="/clubs">Find a training club <span aria-hidden="true">→</span></Link>
      </>}
    </div></section> : <ul className="activity-cards events-cards">{items.map((event) => <li className="activity-card activity-card--event" key={event.id}>
      <div className="event-card__topline"><p className="eyebrow">{event.event_type} {localFixture(event.title,event.summary)&&<span className="sample-label">Local sample</span>}</p><p className={`activity-card__status activity-card__status--${event.event_state}`}>{eventStateLabel(event,now)}</p></div>
      <h2><Link href={`/events/${event.slug}`}>{event.title}</Link></h2>
      <p className="event-card__summary">{event.summary}</p>
      <dl className="event-card__facts"><div><dt>Date</dt><dd>{eventDateLabel(event)}</dd></div><div><dt>Venue</dt><dd>{event.venue}</dd></div></dl>
      <Link className="event-card__link" href={`/events/${event.slug}`}>Event details <span aria-hidden="true">↗</span></Link>
    </li>)}</ul>}
    <Pagination base="/events" param="group" value={group} page={page} pageCount={pageCount} />
  </div>;
}

export function NoticeList({ items, totalCount, view, page, malformed, now }: { items: PublicNotice[]; totalCount: number; view: NoticeView; page: number; malformed: boolean; now:number }) {
  const pageCount = Math.ceil(totalCount / CONTENT_PAGE_SIZE);
  return <div className="activity-listing">
    <ActivityFreshness refreshAt={items.flatMap(notice => [notice.visibility_expires_at,notice.response_deadline_at]).filter((date):date is string => Boolean(date && Date.parse(date)>now)).sort((a,b)=>Date.parse(a)-Date.parse(b))[0] ?? null} serverNow={now} />
    <nav className="activity-filters" aria-label="Filter notices"><Link className="filter-chip" aria-current={view === "current" ? "page" : undefined} href="/notices?view=current">Current</Link><Link className="filter-chip" aria-current={view === "archive" ? "page" : undefined} href="/notices?view=archive">Archive</Link></nav>
    {malformed && <p className="form-message" data-kind="warning" role="status">Invalid filter or page values were corrected. Showing {view === "current" ? "current" : "archived"} notices, page {page}.</p>}
    {!items.length ? <section className="content-state content-state--empty"><div><h2>No {view === "current" ? "current" : "archived"} notices are published</h2><p>Approved notices will appear here when available.</p><Link className="text-link" href="/clubs">Find a training club <span aria-hidden="true">→</span></Link></div></section> : <ul className="activity-cards">{items.map((notice) => <li className="activity-card" key={notice.id}>
      <p className="eyebrow">{notice.category}{noticeIsArchived(notice,now) ? " · Archive" : ""} {localFixture(notice.title,notice.body)&&<span className="sample-label">Local sample</span>}</p><h2><Link href={`/notices/${notice.slug}`}>{notice.title}</Link></h2><p className="activity-card__date">Issued {fmtDay(notice.issued_on)}</p><p>{(notice.summary || notice.body.slice(0, 260))}{!notice.summary && notice.body.length > 260 ? "…" : ""}</p>{notice.response_deadline_at && <p className="activity-card__deadline">{noticeDeadlinePassed(notice, now) ? "Deadline passed" : "Response deadline"}: {fmtDate(notice.response_deadline_at, true)} India time</p>}
    </li>)}</ul>}
    <Pagination base="/notices" param="view" value={view} page={page} pageCount={pageCount} />
  </div>;
}

function Pagination({ base, param, value, page, pageCount }: { base: string; param: string; value: string; page: number; pageCount: number }) {
  if (page > Math.max(1,pageCount)) return <p role="status">This page is beyond the available results. <Link className="text-link" href={`${base}?${param}=${value}`}>Return to the first page</Link></p>;
  if (pageCount <= 1) return null;
  const url = (target: number) => `${base}?${param}=${value}&page=${target}`;
  return <nav aria-label="Pagination" className="activity-pagination">
    {page > 1 ? <Link className="button-secondary" href={url(page - 1)}>Previous</Link> : <span />}
    <span aria-current="page">Page {page} of {pageCount}</span>
    {page < pageCount ? <Link className="button-secondary" href={url(page + 1)}>Next</Link> : <span />}
  </nav>;
}

export function EventDetail({ event, now, cover, banner = false }: { event: PublicEvent; now: number; cover: PublishedPhoto | null; banner?: boolean }) {
  const registrationOpen = isRegistrationOpen(event, now);
  const boundary = nextEventBoundary(event,now);
  const isBirsaMundaEvent = event.slug === "4th-bhagwan-birsa-munda-open-national-taekwondo-championship-2026";
  return <article className="activity-detail">
    <ActivityFreshness refreshAt={boundary} serverNow={now} />
    {banner ? <RdtaEventPosterFigure title={event.title} dateLabel={eventDateLabel(event)} venue={eventLocationLabel(event)} reportingDate={reportingDateFromText(`${event.summary}\n${event.body}`)} eventState={eventStateLabel(event, now)} directionsUrl={event.directions_url} /> : <header className="activity-detail__header">
      <p className="eyebrow">{event.event_type} · {eventStateLabel(event, now)}</p>
      <h1>{event.title}</h1>
      <p className="activity-detail__summary">{event.summary}</p>
    </header>}
    <div className={`activity-detail__layout activity-detail__layout--event${banner ? " activity-detail__layout--banner" : ""}`}>
      {!banner && <div className="activity-detail__media">{cover ? <PublishedPhotoFigure photo={cover} /> : null}</div>}
      <aside aria-label={banner ? "Event contact and directions" : "Event details"} className="activity-detail__aside">
        <dl className="activity-facts">{!banner && <><div><dt>{event.event_state === "postponed" ? "Previous schedule" : "Date and time"}</dt><dd>{eventDateLabel(event)}</dd></div><div><dt>Venue</dt><dd>{eventLocationLabel(event)}{event.directions_url ? <> · <a href={event.directions_url} rel="noopener noreferrer" target="_blank">Directions <span className="sr-only">(opens in a new tab)</span></a></> : null}</dd></div></>}{event.eligibility_text && <div><dt>Eligibility</dt><dd>{event.eligibility_text}</dd></div>}{event.public_contact && <div><dt>Contact</dt><dd>{isBirsaMundaEvent ? <>RDTA enquiries: <EventEnquiryPhoneLinks /></> : event.public_contact}</dd></div>}{banner && event.directions_url && <div><dt>Venue directions</dt><dd><a href={event.directions_url} rel="noopener noreferrer" target="_blank">Open map <span className="sr-only">(opens in a new tab)</span></a></dd></div>}</dl>
        {event.event_state !== "scheduled" ? <p className={`event-state-note event-state-note--${event.event_state}`} role="status">{eventStateLabel(event, now)}{event.status_note ? `: ${event.status_note}` : event.event_state === "postponed" ? ". New date to be confirmed." : "."}</p> : null}
        {event.is_archived && <p className="event-state-note" role="status">This event is archived. Its approved details remain available; registration is unavailable.</p>}
        {event.registration_enabled && event.event_state === "scheduled" ? <section aria-label="Registration" className="registration-panel">
          <h2>Registration</h2><RegistrationAction key={`${event.id}-${now}`} slug={event.slug} open={registrationOpen} serverNow={now} closesAt={event.starts_at || event.start_on ? Math.min(event.date_mode === "timed" ? Date.parse(event.starts_at!) : Date.parse(`${event.start_on}T00:00:00+05:30`), event.registration_deadline_at ? Date.parse(event.registration_deadline_at) : Infinity) : null} />
          {event.registration_instructions && <p>{event.registration_instructions}</p>}{event.registration_deadline_at && <p>Deadline: {fmtDate(event.registration_deadline_at, true)} India time.</p>}{registrationOpen && <p className="editorial-subtle">Registration is completed on the linked external site, not on this website.</p>}
        </section> : null}
      </aside>
      <div className="activity-detail__content">
        {!banner && <div className="activity-body">{paragraphs(event.body)}</div>}
        <p><Link className="text-link" href="/events">← All events</Link></p>
      </div>
    </div>
  </article>;
}

export function NoticeDetail({ notice, now }: { notice: PublicNotice; now:number }) {
  const archived = noticeIsArchived(notice, now); const deadlinePassed = noticeDeadlinePassed(notice, now);
  const refreshAt = [notice.visibility_expires_at,notice.response_deadline_at].filter((date):date is string => Boolean(date && Date.parse(date)>now)).sort((a,b)=>Date.parse(a)-Date.parse(b))[0] ?? null;
  return <article className="activity-detail">
    <ActivityFreshness refreshAt={refreshAt} serverNow={now} />
    <header className="activity-detail__header">
      <p className="eyebrow">{notice.category}{archived ? " · Archive" : ""}</p>
      <h1>{notice.title}</h1>
      {notice.summary && <p className="activity-detail__summary">{notice.summary}</p>}
    </header>
    <div className="activity-detail__layout">
      <div className="activity-detail__content">
        <div className="activity-body">{paragraphs(notice.body)}</div>
        <p><Link className="text-link" href={`/notices?view=${archived ? "archive" : "current"}`}>← {archived ? "Notice archive" : "Current notices"}</Link></p>
      </div>
      <aside aria-label="Notice details" className="activity-detail__aside">
        <dl className="activity-facts"><div><dt>Issued</dt><dd>{fmtDay(notice.issued_on)}</dd></div>{notice.response_deadline_at && <div><dt>Response deadline</dt><dd>{fmtDate(notice.response_deadline_at, true)} India time</dd></div>}</dl>
        {deadlinePassed && <p className="event-state-note" role="status">Deadline passed{notice.response_deadline_at ? ` · ${fmtDate(notice.response_deadline_at, true)} India time` : ""}</p>}
        {archived && <p className="event-state-note" role="status">This notice is in the archive. Its published details remain available.</p>}
        {notice.official_links.length > 0 && <section className="registration-panel"><h2>Official documents and links</h2><ul>{notice.official_links.map((link,index)=><li key={`${link.url}-${index}`}><a href={link.url} target="_blank" rel="noopener noreferrer">{link.label}<span className="sr-only"> (opens in a new tab)</span></a></li>)}</ul></section>}
      </aside>
    </div>
  </article>;
}

export function ActivityUnavailable({ kind, retryHref }: { kind: "event" | "notice"; retryHref?: string }) {
  const base = kind === "event" ? "/events" : "/notices";
  return <section className="content-state content-state--unavailable" role="alert"><div><h1>{kind === "event" ? "Event" : "Notice"} information is temporarily unavailable</h1><p>The approved public information could not be loaded. Please retry shortly.</p><a className="text-link" href={retryHref ?? base}>Retry loading</a> · <Link className="text-link" href={base}>Return to {kind === "event" ? "events" : "notices"}</Link></div></section>;
}
