import type { getActivityReview } from "@/lib/data/admin/activities";

export function ActivityReviewEvidence({ review }: { review: Awaited<ReturnType<typeof getActivityReview>> }) {
  return <section aria-label="Private review evidence"><h3>Recorded verification decisions</h3>{review.evidence.length ? <ul className="editorial-evidence">{review.evidence.map((item,i) => <li key={i}><strong>{item.status ?? "Pending"} · {item.matches_current_revision ? "Matches this exact revision" : "Requires a new approval"}</strong><p>{item.summary}</p>{item.reference && <p>Private source reference: {item.reference}</p>}{item.approved_at && <time dateTime={item.approved_at}>{new Intl.DateTimeFormat("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"}).format(new Date(item.approved_at))}</time>}</li>)}</ul> : <p>No source verification has been recorded. Record approval for this submitted revision before publishing.</p>}</section>;
}
