import Link from "next/link";

type RevisionSummary = {
  id: string;
  entity_id: string;
  revision_number: number;
  state: string;
  title: string | null;
  updated_at: string;
  rejection_reason: string | null;
};

const stateLabel: Record<string, string> = {
  draft: "Draft",
  submitted: "Submitted for review",
  rejected: "Changes requested",
  published: "Published",
  superseded: "Superseded",
};
const revisionDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

export function EditorialRevisionList({ rows, label, basePath, untitled, canReview }: {
  rows: RevisionSummary[];
  label: string;
  basePath: string;
  untitled: string;
  canReview: boolean;
}) {
  const byEntity = new Map<string, RevisionSummary[]>();
  for (const row of rows) {
    const history = byEntity.get(row.entity_id);
    if (history) history.push(row);
    else byEntity.set(row.entity_id, [row]);
  }

  return <ul className="editorial-list" aria-label={label}>
    {Array.from(byEntity, ([entityId, revisions]) => {
      const [latest, ...history] = revisions.sort((a, b) => b.revision_number - a.revision_number);
      return <li key={entityId}>
        <div>
          <strong>{latest.title || untitled}</strong>
          <p>{stateLabel[latest.state] ?? latest.state} · revision {latest.revision_number} · updated <time dateTime={latest.updated_at}>{revisionDate.format(new Date(latest.updated_at))}</time></p>
          {latest.rejection_reason && <p className="editorial-rejection">Administrator feedback: {latest.rejection_reason}</p>}
          {history.length > 0 && <details className="editorial-history">
            <summary>Revision history ({history.length})</summary>
            <ul>{history.map((revision) => <li key={revision.id}>
              <Link className="text-link" href={`${basePath}/${revision.id}`}>Revision {revision.revision_number}</Link>
              {` · ${stateLabel[revision.state] ?? revision.state} · `}<time dateTime={revision.updated_at}>{revisionDate.format(new Date(revision.updated_at))}</time>
            </li>)}</ul>
          </details>}
        </div>
        <Link className="text-link" href={`${basePath}/${latest.id}`}>{latest.state === "submitted" && canReview ? "Review" : "Open"}<span aria-hidden="true"> →</span></Link>
      </li>;
    })}
  </ul>;
}
