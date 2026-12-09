import type { Metadata } from "next";
import Link from "next/link";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { getAdminDashboardSummary } from "@/lib/data/admin/site-administration";
import { LiveVisitorCount } from "@/components/admin/live-visitor-count";
import { PageVisitSummary } from "@/components/admin/page-visit-summary";

export const metadata: Metadata = { title: "RDTA admin dashboard" };

const quickActions = [
  { href: "/admin/content/clubs/new", label: "Add a club", detail: "Create a club record" },
  { href: "/admin/events/new", label: "Add an event", detail: "Draft an association event" },
  { href: "/admin/notices/new", label: "Add a notice", detail: "Share an official update" },
  { href: "/admin/achievements/new", label: "Add an achievement", detail: "Record a result or award" },
  { href: "/admin/media", label: "Upload photos", detail: "Manage approved gallery media" },
];

export default async function AdminDashboardPage() {
  const { staff } = await requireStaffCapability("dashboard:access");
  let summary: Awaited<ReturnType<typeof getAdminDashboardSummary>> | null = null;
  try { summary = await getAdminDashboardSummary(); } catch { /* counts are optional; editing stays available */ }

  return (
    <section aria-labelledby="dashboard-title" className="admin-dashboard">
      <header className="admin-dashboard__intro admin-dashboard__welcome">
        <div>
          <p className="eyebrow">RDTA administration</p>
          <h1 id="dashboard-title">Good to see you, {staff.display_name}</h1>
          <p className="intro-copy">Your workspace for keeping the association website accurate and up to date.</p>
        </div>
        <Link className="button-secondary admin-dashboard__view-site" href="/">View public website <span aria-hidden="true">↗</span></Link>
      </header>

      <LiveVisitorCount />
      <PageVisitSummary />

      <section className="admin-dashboard__summary" aria-labelledby="summary-title">
        <div className="admin-dashboard__section-heading">
          <div><p className="eyebrow">Priority overview</p><h2 id="summary-title">Needs attention</h2></div>
          {summary && <span className="admin-dashboard__live-label"><span aria-hidden="true" /> Live data</span>}
        </div>
        {summary ? <div className="admin-metrics admin-metrics--interactive">
          <Link aria-label={`${summary.submitted_revisions} club updates to review. Open updates`} className="admin-metric-card admin-metric-card--review" href="/admin/content">
            <span className="admin-metric-card__label">Club updates to review</span>
            <strong>{summary.submitted_revisions}</strong>
            <span className="admin-metric-card__hint">{summary.submitted_revisions ? "Open review queue →" : "No submitted updates"}</span>
          </Link>
          <Link aria-label={`${summary.verification_overdue} clubs due for verification. Open clubs`} className="admin-metric-card" href="/admin/clubs">
            <span className="admin-metric-card__label">Clubs due for review</span>
            <strong>{summary.verification_overdue}</strong>
            <span className="admin-metric-card__hint">Check club records →</span>
          </Link>
          <Link aria-label={`${summary.unpublished_or_inactive} unpublished or inactive clubs. Open clubs`} className="admin-metric-card" href="/admin/clubs">
            <span className="admin-metric-card__label">Unpublished or inactive</span>
            <strong>{summary.unpublished_or_inactive}</strong>
            <span className="admin-metric-card__hint">Review club status →</span>
          </Link>
        </div> : <p className="form-message admin-dashboard__data-notice" data-kind="warning" role="status">Live counts are temporarily unavailable. Your editing links are still available below.</p>}
        {summary && summary.submitted_revisions === 0 && summary.verification_overdue === 0 && summary.unpublished_or_inactive === 0 ? <p className="admin-dashboard__all-clear"><span aria-hidden="true">✓</span> No club-related follow-up is due right now. You can still create new content below.</p> : null}
      </section>

      <section className="admin-dashboard__quick-actions" aria-labelledby="quick-actions-title">
        <div className="admin-dashboard__section-heading">
          <div><p className="eyebrow">Create and update</p><h2 id="quick-actions-title">Quick actions</h2></div>
          <Link className="text-link" href="/admin/manage">All content sections →</Link>
        </div>
        <nav className="admin-quick-actions" aria-label="Quick actions">
          {quickActions.map((action, index) => <Link className="admin-quick-action" href={action.href} key={action.href}>
            <span aria-hidden="true" className="admin-quick-action__index">0{index + 1}</span>
            <span className="admin-quick-action__text"><strong>{action.label}</strong><span>{action.detail}</span></span>
            <span aria-hidden="true" className="admin-quick-action__arrow">↗</span>
          </Link>)}
        </nav>
      </section>

      <section aria-label="More administration tools" className="admin-dashboard__tools">
        <Link className="admin-tool-card" href="/admin/settings">
          <span aria-hidden="true" className="admin-tool-card__symbol">01</span>
          <span><strong>Website settings</strong><small>Homepage, contact details, social links and policy text</small></span>
          <span aria-hidden="true">→</span>
        </Link>
        <Link className="admin-tool-card" href="/admin/staff">
          <span aria-hidden="true" className="admin-tool-card__symbol">02</span>
          <span><strong>Administrator access</strong><small>Invite and manage people who can update RDTA</small></span>
          <span aria-hidden="true">→</span>
        </Link>
      </section>
    </section>
  );
}
