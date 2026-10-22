import Link from "next/link";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { getAdminDashboardSummary } from "@/lib/data/admin/site-administration";

export default async function AdminDashboardPage() {
  const { staff } = await requireStaffCapability("dashboard:access");
  let summary: Awaited<ReturnType<typeof getAdminDashboardSummary>> | null = null;
  try { summary = await getAdminDashboardSummary(); } catch { /* show truthful unavailable state */ }
  return (
    <section aria-labelledby="dashboard-title" className="panel">
      <p className="eyebrow">Dashboard foundation</p>
      <h1 id="dashboard-title">Welcome, {staff.display_name}</h1>
      <p className="intro-copy">Your active staff role is <strong>{staff.role}</strong>.</p>
      <p className="form-message" data-kind="success" role="status">Staff dashboard access is protected by an active account and verified two-factor authentication.</p>
      {summary ? <dl className="admin-metrics"><div><dt>Submitted club revisions</dt><dd>{summary.submitted_revisions}</dd></div><div><dt>Active clubs overdue for factual review</dt><dd>{summary.verification_overdue}</dd></div><div><dt>Unpublished, inactive or archived club records</dt><dd>{summary.unpublished_or_inactive}</dd></div></dl> : <p className="form-message" data-kind="warning" role="status">Live dashboard counts are unavailable until the protected database operations can be reached.</p>}
      <div className="admin-dashboard-links"><Link className="button-primary" href="/admin/content">Open editorial workflow</Link><Link className="button-secondary" href="/admin/clubs">Manage clubs</Link>{staff.role === "admin" && <><Link className="button-secondary" href="/admin/localities">Manage localities</Link><Link className="button-secondary" href="/admin/settings">Edit official site content</Link><Link className="text-link" href="/admin/staff">Manage provisioned staff access</Link></>}</div>
    </section>
  );
}
