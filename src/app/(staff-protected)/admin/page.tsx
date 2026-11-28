import Link from "next/link";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { getAdminDashboardSummary } from "@/lib/data/admin/site-administration";

export default async function AdminDashboardPage() {
  const { staff } = await requireStaffCapability("dashboard:access");
  let summary: Awaited<ReturnType<typeof getAdminDashboardSummary>> | null = null;
  try { summary = await getAdminDashboardSummary(); } catch { /* show truthful unavailable state */ }
  return (
    <section aria-labelledby="dashboard-title" className="panel admin-dashboard">
      <header className="admin-dashboard__intro">
        <p className="eyebrow">Staff dashboard</p>
        <h1 id="dashboard-title">Welcome, {staff.display_name}</h1>
        <p className="intro-copy">Manage approved public information and association updates from one place.</p>
      </header>
      <p className="form-message admin-dashboard__access" data-kind="success" role="status">Signed in with your passkey. Your active staff role is <strong>{staff.role}</strong>.</p>
      <section aria-labelledby="review-summary-title" className="admin-dashboard__summary">
        <div className="admin-dashboard__section-heading"><h2 id="review-summary-title">Review summary</h2><p>Current club records and submitted updates</p></div>
        {summary ? <dl className="admin-metrics"><div><dt>Submitted club revisions</dt><dd>{summary.submitted_revisions}</dd></div><div><dt>Active clubs due for factual review</dt><dd>{summary.verification_overdue}</dd></div><div><dt>Unpublished, inactive or archived clubs</dt><dd>{summary.unpublished_or_inactive}</dd></div></dl> : <p className="form-message" data-kind="warning" role="status">Live dashboard counts are unavailable until protected Convex operations can be reached.</p>}
      </section>
      <nav aria-label="Dashboard actions" className="admin-dashboard-links">
        <Link className="button-primary" href="/admin/content">Review submitted updates</Link>
        <Link className="button-secondary" href="/admin/clubs">Manage clubs</Link>
        {staff.role === "admin" && <><Link className="button-secondary" href="/admin/localities">Manage localities</Link><Link className="button-secondary" href="/admin/settings">Edit site content</Link><Link className="text-link" href="/admin/staff">Manage staff access</Link></>}
      </nav>
    </section>
  );
}
