import type { EventPayload, NoticePayload } from "@/lib/domain/events-notices";

const labels: Record<string,string> = {
  event_type:"Event type",date_mode:"Schedule mode",starts_at:"Starts",ends_at:"Ends (if confirmed)",start_on:"First day",end_on:"Final day (inclusive)",timezone:"Timezone",venue:"Venue",address:"Address",directions_url:"Directions",eligibility_text:"Eligibility",public_contact:"Public contact",event_state:"Operational state",status_note:"Status note",registration_enabled:"Registration enabled",registration_url:"Approved registration destination",registration_instructions:"Registration instructions",registration_deadline_at:"Registration deadline",cover_media_id:"Approved cover media reference",category:"Category",issued_on:"Issued",response_deadline_at:"Response deadline",visibility_expires_at:"Visibility expiry",slug:"Stable URL slug",
};
function display(key: string, value: unknown) {
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value !== "string" || !value) return "Not supplied";
  if (key.endsWith("_at")) return new Intl.DateTimeFormat("en-IN", {timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"}).format(new Date(value)) + " (India time)";
  return value;
}
export function ActivityPreview({ payload }: { payload: EventPayload | NoticePayload }) {
  return <div className="activity-detail"><p className="event-state-note">Private revision preview. These values are not public until reviewed and published.</p><h2>{payload.title || "Untitled revision"}</h2>{payload.summary && <p className="activity-detail__summary">{payload.summary}</p>}<dl className="activity-facts">{Object.entries(labels).filter(([key]) => key in payload).map(([key,label]) => <div key={key}><dt>{label}</dt><dd>{display(key, (payload as unknown as Record<string,unknown>)[key])}</dd></div>)}</dl><div className="activity-body">{payload.body.split(/\n\s*\n/).filter(Boolean).map((paragraph,i) => <p key={i}>{paragraph}</p>)}</div>{payload.kind === "notice" && payload.official_links.length > 0 && <section><h3>Approved official links</h3><ul>{payload.official_links.map((link,i) => <li key={i}><a href={link.url} target="_blank" rel="noopener noreferrer">{link.label}<span className="sr-only"> (opens in a new tab)</span></a></li>)}</ul></section>}</div>;
}
