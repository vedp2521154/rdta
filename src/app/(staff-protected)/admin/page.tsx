import Link from "next/link";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { getAdminDashboardSummary } from "@/lib/data/admin/site-administration";

const quickActions = [
  { href: "/admin/content/clubs/new", label: "Add a club" },
  { href: "/admin/events/new", label: "Add an event" },
  { href: "/admin/notices/new", label: "Add a notice" },
  { href: "/admin/achievements/new", label: "Add an achievement" },
  { href: "/admin/media", label: "Upload photos" },
];

export default async function AdminDashboardPage() {
  const { staff } = await requireStaffCapability("dashboard:access");
  let summary: Awaited<ReturnType<typeof getAdminDashboardSummary>> | null = null;
  try { summary = await getAdminDashboardSummary(); } catch { /* counts are optional; editing stays available */ }

  return (
    <section aria-labelledby="dashboard-title" className="admin-dashboard">
      <header className="admin-dashboard__intro">
        <p className="eyebrow">RDTA administration</p>
        <h1 id="dashboard-title">Welcome, {staff.display_name}</h1>
        <p className="intro-copy">Edit the website, add updates, and manage administrator access.</p>
      </header>
      <p className="form-message admin-dashboard__access" data-kind="success" role="status">Signed in as an active administrator.</p>

      <section className="admin-dashboard__summary" aria-labelledby="summary-title">
        <div className="admin-dashboard__section-heading"><h2 id="summary-title">At a glance</h2><Link className="text-link" href="/admin/content">Review updates →</Link></div>
        {summary ? <dl className="admin-metrics">
          <div><dt>Club updates to review</dt><dd>{summary.submitted_revisions}</dd></div>
          <div><dt>Clubs due for review</dt><dd>{summary.verification_overdue}</dd></div>
          <div><dt>Unpublished or inactive clubs</dt><dd>{summary.unpublished_or_inactive}</dd></div>
        </dl> : <p className="staff-subtle">Live counts are temporarily unavailable. Content editing remains available.</p>}
      </section>

      <section className="admin-dashboard__quick-actions" aria-labelledby="quick-actions-title">
        <div className="admin-dashboard__section-heading"><h2 id="quick-actions-title">Quick actions</h2><p>Add new website content</p></div>
        <nav className="admin-dashboard-links" aria-label="Quick actions">
          {quickActions.map((action) => <Link className="button-secondary" href={action.href} key={action.href}>{action.label}</Link>)}
        </nav>
      </section>

      <nav className="admin-dashboard__primary-links" aria-label="Admin areas">
        <Link className="admin-home-card" href="/admin/manage"><span className="eyebrow">Edit and publish</span><strong>Website content</strong><span>Home, about, contact, clubs, events, notices, results, photos and locations.</span><b>Open content manager →</b></Link>
        <Link className="admin-home-card" href="/admin/staff"><span className="eyebrow">Access control</span><strong>Administrators</strong><span>Invite another admin by email, see pending invitations, or deactivate access.</span><b>Manage administrators →</b></Link>
      </nav>
    </section>
  );
}
