import Link from "next/link";
import { associationContactAction } from "@/lib/domain/clubs";
import type { ClubDirectoryResult, ClubLocalityOption, PublicClubDetail } from "@/lib/data/public/clubs";
import { formatAssociationDate } from "@/lib/data/public/collection-state";
import { Breadcrumb, ContentState, PageIntro, PageMain } from "@/components/public/public-page";
import { PublishedPhotoFigure } from "@/components/public/published-photo";
import type { PublishedPhoto } from "@/lib/data/public/media";

const ASSOCIATION_PROFILE_SLUG = "ranchi-district-taekwondo-association";
const LOCATION_SHORTCUTS = [
  { slug: "ranchi-district-taekwondo-association", label: "Dhurwa · RDTA" },
  { slug: "kanke-road-taekwondo-club", label: "Gandhi Nagar" },
  { slug: "ranchi-press-club-taekwondo-centre", label: "Press Club · Morabadi" },
] as const;

export function ClubDirectory({
  result,
  localities,
  query,
  locality,
  page,
  malformed,
}: {
  result: ClubDirectoryResult;
  localities: ClubLocalityOption[];
  query: string;
  locality: string;
  page: number;
  malformed: boolean;
}) {
  const hasFilters = Boolean(query || locality);
  const pageCount = result.status === "available" ? result.pageCount : 0;
  const totalCount = result.status === "available" ? result.totalCount : 0;
  const outOfRange = result.status === "available" && page > 1 && page > pageCount;
  const hrefForPage = (nextPage: number) => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (locality) params.set("locality", locality);
    params.set("page", String(nextPage));
    return `/clubs?${params.toString()}`;
  };
  const visibleLocationShortcuts = result.status === "available" && !hasFilters && !malformed && page === 1
    ? LOCATION_SHORTCUTS.filter((location) => result.items.some((club) => club.slug === location.slug))
    : [];

  return (
    <PageMain wide>
      <Breadcrumb current="Find a club" />
      <PageIntro
        eyebrow="Club & branch directory · Ranchi"
        title="Find a club or branch"
        description="Browse published club and branch details by name or locality, then contact the location to confirm training."
      />

      <form action="/clubs" className="club-search" method="get">
        <div className="club-search__fields">
          <div className="club-search__field">
            <label htmlFor="club-query">Club name or locality</label>
            <input
              autoComplete="off"
              id="club-query"
              maxLength={100}
              name="q"
              placeholder="Search clubs, branches or localities"
              type="search"
              defaultValue={query}
            />
          </div>
          <div className="club-search__field">
            <label htmlFor="club-locality">Locality</label>
            <select defaultValue={locality} id="club-locality" name="locality">
              <option value="">All localities</option>
              {!localities.some((option) => option.slug === locality) && locality
                ? <option value={locality}>Unavailable locality</option>
                : null}
              {localities.map((option) => <option key={option.slug} value={option.slug}>{option.label}</option>)}
            </select>
          </div>
        </div>
        <div className="club-search__actions">
          <button className="button-primary" type="submit">Search clubs</button>
          {hasFilters || malformed ? <Link className="text-link" href="/clubs">Clear filters</Link> : null}
        </div>
      </form>

      {visibleLocationShortcuts.length > 0 ? (
        <section aria-labelledby="club-location-shortcuts-title" className="club-location-shortcuts">
          <div className="club-location-shortcuts__intro">
            <p className="eyebrow">Association locations</p>
            <h2 id="club-location-shortcuts-title">Dhurwa, Gandhi Nagar and Press Club</h2>
            <p>Jump to the published club or branch profile for each location.</p>
          </div>
          <nav aria-label="Published club and branch locations" className="club-location-shortcuts__links">
            {visibleLocationShortcuts.map((location) => <Link href={`#club-${location.slug}`} key={location.slug}>{location.label}<span aria-hidden="true">↓</span></Link>)}
          </nav>
        </section>
      ) : null}

      <aside aria-labelledby="club-directory-guide-title" className="club-directory-guide">
        <div>
          <p className="eyebrow">Planning your first visit?</p>
          <h2 id="club-directory-guide-title">Confirm the details with the club</h2>
        </div>
        <p>Class times, age groups, trial sessions, fees and equipment can vary by location. Check the club profile and contact the club to confirm what you need before visiting.</p>
      </aside>

      {malformed ? <p className="club-directory__normalization" role="status">Some URL filters were invalid and have been reset.</p> : null}

      {result.status === "unavailable" ? (
        <ContentState kind="unavailable" title="Club information isn’t available right now">
          <p>The directory could not be loaded. Please try again shortly.</p>
          <Link className="text-link" href="/clubs?retry=1">Try again <span aria-hidden="true">↻</span></Link>
        </ContentState>
      ) : (
        <section aria-labelledby="club-results-title" className="club-results">
          <div className="club-results__summary">
            <h2 id="club-results-title">Club results</h2>
            <p aria-live="polite" role="status">{totalCount} {totalCount === 1 ? "club profile" : "club profiles"}</p>
          </div>

          {outOfRange ? (
            <ContentState kind="empty" title="There are no clubs on this page">
              <p>{totalCount > 0
                ? `There are ${totalCount} matching club profiles across ${pageCount} ${pageCount === 1 ? "page" : "pages"}.`
                : hasFilters ? "No clubs match these filters." : "No club profiles are published yet."}</p>
              <Link className="text-link" href={hrefForPage(1)}>Return to the first page <span aria-hidden="true">→</span></Link>
            </ContentState>
          ) : result.items.length > 0 ? (
            <ul className="club-card-grid">
              {result.items.map((club) => {
                const schedule = scheduleLines(club.schedule);
                const schedulePreview = schedule.lines.slice(0, 2).map((line) => `${line.day} ${line.times.join(", ")}`).join(" · ");
                const verifiedDate = formatAssociationDate(club.lastVerifiedOn);
                return (
                  <li className="club-card" id={`club-${club.slug}`} key={club.slug}>
                    <div className="club-card__content">
                      <p className="club-card__locality">{club.locality}</p>
                      <h3><Link href={`/clubs/${club.slug}`}>{club.name}</Link></h3>
                      <p className="club-card__address">{club.address}</p>
                      {club.description ? <p className="club-card__description">{club.description}</p> : null}
                      {club.eligibility ? <p className="club-card__detail club-card__detail--eligibility"><strong>Age and eligibility:</strong> {club.eligibility}</p> : null}
                      <p className="club-card__detail"><strong>Class times:</strong> {schedulePreview || "Contact the club to confirm"}{schedule.lines.length > 2 ? " · More times in club details" : ""}</p>
                      {club.verificationOverdue ? <p className="club-card__verification" role="status">Please confirm current details before visiting.</p> : verifiedDate ? <p className="club-card__verified">Details checked {verifiedDate}</p> : null}
                      {club.isSample ? <span className="sample-label">Local sample</span> : null}
                      <div className="club-card__actions">
                        <Link className="button-secondary" href={`/clubs/${club.slug}`}>{club.slug === ASSOCIATION_PROFILE_SLUG ? "Association details" : "Club details"}</Link>
                        {club.contacts.phone ? <a className="button-primary" href={club.contacts.phone}>Call</a> : null}
                        {club.contacts.whatsapp ? <a className="button-secondary" href={club.contacts.whatsapp} rel="noopener noreferrer" target="_blank">WhatsApp<span className="sr-only"> (opens in a new tab)</span></a> : null}
                        {club.contacts.directions ? <a className="text-link" href={club.contacts.directions} rel="noopener noreferrer" target="_blank">Directions <span aria-hidden="true">↗</span><span className="sr-only"> (opens in a new tab)</span></a> : null}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <ContentState kind="empty" title={hasFilters ? "No clubs match these filters" : "No club profiles are published yet"}>
              <p>{hasFilters
                ? "Try another club name or locality, or clear the filters to see all published clubs."
                : "Verified club locations and public contact details will appear here when they are approved for sharing."}</p>
              {hasFilters ? <Link className="text-link" href="/clubs">Clear filters <span aria-hidden="true">→</span></Link> : null}
            </ContentState>
          )}

          {pageCount > 1 && !outOfRange ? (
            <nav aria-label="Club directory pages" className="club-pagination">
              {page <= 1
                ? <span aria-disabled="true" className="club-pagination__disabled">Previous</span>
                : <Link href={hrefForPage(page - 1)}>Previous</Link>}
              <ol>
                {Array.from({ length: Math.min(5, pageCount) }, (_, index) => Math.max(1, Math.min(page - 2, pageCount - 4)) + index).map((number) => (
                  <li key={number}>
                    <Link aria-current={number === page ? "page" : undefined} href={hrefForPage(number)}>{number}</Link>
                  </li>
                ))}
              </ol>
              {page >= pageCount
                ? <span aria-disabled="true" className="club-pagination__disabled">Next</span>
                : <Link href={hrefForPage(page + 1)}>Next</Link>}
            </nav>
          ) : null}
        </section>
      )}
    </PageMain>
  );
}

type ScheduleLine = { day: string; times: string[] };
const DAYS: ReadonlyArray<[string, string]> = [
  ["monday", "Monday"], ["tuesday", "Tuesday"], ["wednesday", "Wednesday"],
  ["thursday", "Thursday"], ["friday", "Friday"], ["saturday", "Saturday"], ["sunday", "Sunday"],
];

function scheduleLines(value: unknown): { lines: ScheduleLine[]; note: string | null } {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return { lines: [], note: null };
  const schedule = value as Record<string, unknown>;
  const lines = DAYS.flatMap(([key, day]) => {
    const rawSlots = schedule[key];
    if (!Array.isArray(rawSlots)) return [];
    const times = rawSlots.flatMap((slot) => {
      if (typeof slot === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d\s*(?:-|–|to)\s*(?:[01]\d|2[0-3]):[0-5]\d$/i.test(slot.trim())) return [slot.trim().replace(/\s*(?:-|–|to)\s*/i, " – ")];
      if (typeof slot !== "object" || slot === null || Array.isArray(slot)) return [];
      const row = slot as Record<string, unknown>;
      const start = row.start_time ?? row.start ?? row.from;
      const end = row.end_time ?? row.end ?? row.to;
      if (typeof start !== "string" || typeof end !== "string") return [];
      if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(start) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(end)) return [];
      return [`${start} – ${end}`];
    });
    return times.length ? [{ day, times }] : [];
  });
  return { lines, note: typeof schedule.note === "string" && schedule.note.trim() ? schedule.note.trim().slice(0, 500) : null };
}

export function ClubDetails({ club, cover, privatePreview = false }: { club: PublicClubDetail; cover: PublishedPhoto | null; privatePreview?: boolean }) {
  const associationAction = associationContactAction(club.associationContact);
  const schedule = scheduleLines(club.schedule);
  const verifiedDate = formatAssociationDate(club.lastVerifiedOn) ?? club.lastVerifiedOn;
  const isAssociation = club.slug === ASSOCIATION_PROFILE_SLUG;
  const contactLabel = isAssociation ? "association" : "club";

  return (
    <PageMain wide>
      {privatePreview ? <div className="private-preview-banner" role="note"><strong>Private preview</strong><span>Only authorized staff can see this draft. It is not published.</span></div> : <Breadcrumb current={club.name} />}
      <PageIntro eyebrow={`${isAssociation ? "Association profile" : "Club details"} · ${club.locality ?? "Ranchi"}`} title={club.name} description={isAssociation ? "Association contact details and training enquiries in Ranchi." : club.locality ? `Training information in ${club.locality}, Ranchi.` : "Public training information from Ranchi."} />

      {club.state === "inactive" ? <div className="club-detail__inactive" role="status"><span aria-hidden="true">i</span><p>Training currently inactive.</p></div> : null}
      {club.verificationOverdue ? <div className="club-detail__verification" role="status"><span aria-hidden="true">↻</span><p>Please confirm current club details before making plans.</p></div> : null}

      <div className="club-detail-grid">
        <div className="club-detail__main">
          {cover && <PublishedPhotoFigure photo={cover} />}
          {privatePreview && club.coverMediaId && !cover && <p className="form-message" data-kind="warning" role="status">The selected cover photo is unavailable.</p>}
          <section aria-labelledby="club-address-title" className="club-detail-panel">
            <p className="eyebrow">{isAssociation ? "Association contact address" : "Training location"}</p>
            <h2 id="club-address-title">Address</h2>
            <address>{club.address}</address>
            {club.locality ? <p className="club-detail__locality">{club.locality}, Ranchi</p> : <p className="club-detail__locality">Locality information is not available.</p>}
          </section>

          {club.description ? <section className="club-detail-panel"><h2>{isAssociation ? "About the association" : "Club information"}</h2><p className="club-detail__copy">{club.description}</p></section> : null}
          {club.joiningInstructions && club.state === "active" ? <section className="club-detail-panel"><p className="eyebrow">Getting started</p><h2>Joining information</h2><p className="club-detail__copy">{club.joiningInstructions}</p></section> : null}

          {(!isAssociation || schedule.lines.length > 0 || schedule.note) && <section className="club-detail-panel"><p className="eyebrow">Training details</p><h2>Schedule</h2>
            {schedule.lines.length ? <dl className="club-schedule">{schedule.lines.map((line) => <div key={line.day}><dt>{line.day}</dt><dd>{line.times.join(", ")}</dd></div>)}</dl> : <p className="club-detail__copy">Contact the {contactLabel} to confirm training times.</p>}
            {schedule.note ? <p className="club-detail__copy club-schedule__note">{schedule.note}</p> : null}
          </section>}

          {club.eligibility ? <section className="club-detail-panel"><p className="eyebrow">Eligibility</p><h2>Who can enquire</h2><p className="club-detail__copy">{club.eligibility}</p></section> : null}
          {club.coachSummary ? <section className="club-detail-panel"><p className="eyebrow">Coaching</p><h2>Coach information</h2><p className="club-detail__copy">{club.coachSummary}</p></section> : null}
        </div>

        <aside className="club-detail__aside">
          <section aria-labelledby="club-contact-title" className="club-contact-panel">
            <p className="eyebrow">Next steps</p>
            <h2 id="club-contact-title">{club.state === "active" ? "Contact & directions" : "Association contact"}</h2>
            {club.state === "active" && privatePreview ? (
              <div className="club-contact-actions club-preview-contact-values">
                {club.contacts.phone ? <p>Phone: <span>{club.phoneE164}</span></p> : null}
                {club.contacts.whatsapp ? <p>WhatsApp: <span>{club.whatsappE164}</span></p> : null}
                {club.contacts.email ? <p>Email: <span>{club.email}</span></p> : null}
                {club.contacts.directions ? <p>Directions URL: <span>{club.directionsUrl}</span></p> : null}
              </div>
            ) : club.state === "active" ? (
              <div className="club-contact-actions">
                {club.contacts.phone ? <a className="button-primary" href={club.contacts.phone}>Call {contactLabel}</a> : null}
                {club.contacts.whatsapp ? <a className="button-secondary" href={club.contacts.whatsapp} rel="noopener noreferrer" target="_blank">WhatsApp {contactLabel}<span className="sr-only"> (opens in a new tab)</span></a> : null}
                {club.contacts.email ? <a className="button-secondary" href={club.contacts.email}>{isAssociation ? "Email association" : "Email about this club"}</a> : null}
                {club.contacts.directions ? <a className="text-link" href={club.contacts.directions} rel="noopener noreferrer" target="_blank">Get directions <span aria-hidden="true">↗</span><span className="sr-only"> (opens in a new tab)</span></a> : null}
              </div>
            ) : null}
            {privatePreview ? <p className="club-contact-panel__note">This preview does not activate contact or directions links.</p> : associationAction ? <p className="club-association-contact">Association contact: <a href={associationAction.href}>{associationAction.label}</a></p> : club.associationContact
              ? <p className="club-association-contact">Association contact information: {club.associationContact} <Link href="/contact">Contact options</Link></p>
              : <p className="club-association-contact">For help, <Link href="/contact">see association contact options</Link>.</p>}
            {club.state === "active" && !club.contacts.phone && !club.contacts.whatsapp && !club.contacts.email ? <p className="club-contact-panel__note">No club contact action is available.</p> : null}
          </section>
          <section className="club-detail-panel club-verification-panel">
            <p className="eyebrow">Public record</p>
            <h2>{privatePreview ? "Verification date" : "Details verified"}</h2>
            <p>{verifiedDate || (privatePreview ? "Not entered" : "Verification date not listed. Contact the club to confirm details.")}</p>
          </section>
        </aside>
      </div>
      {!privatePreview && <div className="club-detail__back"><Link className="text-link" href="/clubs"><span aria-hidden="true">←</span> Back to clubs</Link></div>}
    </PageMain>
  );
}
