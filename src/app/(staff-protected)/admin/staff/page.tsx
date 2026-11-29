import type { Metadata } from "next";
import Link from "next/link";
import { clerkClient } from "@clerk/nextjs/server";
import { changeStaffAccessAction, inviteAdminAction, revokeAdminInvitationAction } from "@/lib/auth/actions";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { listStaffAccess } from "@/lib/data/admin/staff-access";

export const metadata: Metadata = { title: "Administrator accounts" };

const RESULT_MESSAGES: Record<string, string> = {
  invited: "Invitation sent. The email link expires in 7 days and grants admin access after acceptance.",
  granted: "The verified existing account now has admin access.",
  "granted-warning": "The verified account has admin access. Clerk could not refresh its invitation marker, but Convex access is active.",
  "invite-exists": "A pending RDTA administrator invitation already exists for that email.",
  "invite-revoked": "The pending invitation was revoked.",
  "invite-not-found": "That pending RDTA administrator invitation could not be found.",
  "invalid-email": "Enter a valid email address.",
  "email-unverified": "That email belongs to an existing account but is not verified. Ask its owner to verify it, then invite it again.",
  "invalid-site-origin": "The site URL is not valid for an invitation. Set the website's public URL and retry.",
  deactivated: "Admin access was deactivated immediately.",
  reactivated: "Admin access was restored.",
  "last-admin": "The last active administrator cannot be deactivated.",
  "not-found": "That administrator record could not be found.",
  invalid: "The submitted administrator change was invalid.",
  unavailable: "Administrator access management is temporarily unavailable.",
  failed: "The operation failed. Refresh the page and try again.",
  "self-change": "Use another administrator account to change your own access.",
};

export default async function AdminManagementPage({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const { identity } = await requireStaffCapability("staff:manage");
  const params = await searchParams;
  let admins: Awaited<ReturnType<typeof listStaffAccess>> = [];
  let failed = false;
  try { admins = (await listStaffAccess()).filter((member) => member.role === "admin"); } catch { failed = true; }

  const emailByUserId = new Map<string, string>();
  let pendingInvitations: { id: string; email: string; createdAt: number }[] = [];
  let clerkUnavailable = false;
  try {
    const clerk = await clerkClient();
    const userIds = admins.flatMap((member) => member.clerk_user_id ? [member.clerk_user_id] : []);
    if (userIds.length) {
      const userResponse = await clerk.users.getUserList({ userId: userIds, limit: 100 });
      for (const user of userResponse.data) {
        if (user.primaryEmailAddress) emailByUserId.set(user.id, user.primaryEmailAddress.emailAddress);
      }
    }
    const invitations = await clerk.invitations.getInvitationList({ status: "pending", limit: 100 });
    pendingInvitations = invitations.data
      .filter((invitation) => invitation.publicMetadata?.rdtaRole === "admin")
      .map((invitation) => ({ id: invitation.id, email: invitation.emailAddress, createdAt: invitation.createdAt }));
  } catch { clerkUnavailable = true; }

  const resultMessage = params.result ? RESULT_MESSAGES[params.result] : undefined;

  return (
    <section aria-labelledby="staff-title" className="admin-content-page">
      <p className="eyebrow">Access control</p>
      <h1 id="staff-title">Administrator accounts</h1>
      <p className="intro-copy">Only administrators can sign in. Add a person by email to grant full control of all website content and settings.</p>
      <p className="editorial-back"><Link href="/admin">← Dashboard</Link></p>
      {resultMessage && <p className="form-message" data-kind={params.result === "invited" || params.result === "granted" || params.result === "granted-warning" || params.result === "invite-revoked" || params.result === "deactivated" || params.result === "reactivated" ? "success" : "error"} role="status">{resultMessage}</p>}

      <section className="staff-invitation" aria-labelledby="invite-admin-title">
        <h2 id="invite-admin-title">Add an administrator</h2>
        <form action={inviteAdminAction} className="staff-invitation-form">
          <label className="form-field"><span>Email address</span><input autoComplete="email" className="form-control" maxLength={320} name="email" placeholder="person@example.com" required type="email" /></label>
          <button className="button-primary" type="submit">Invite as administrator</button>
          <p className="staff-subtle">A new account receives a private Clerk invitation. An existing verified account is added immediately. Each administrator can edit all site content, publish updates, and manage other admins.</p>
        </form>
      </section>

      <section className="admin-content-section" aria-labelledby="current-admins-title">
        <div className="admin-dashboard__section-heading"><h2 id="current-admins-title">Current administrators</h2><p>{admins.length} account{admins.length === 1 ? "" : "s"}</p></div>
        {failed && <p className="form-message" data-kind="error" role="alert">The administrator list could not be loaded. Try again when Convex is available.</p>}
        {!failed && admins.length === 0 && <p className="editorial-empty">No administrator records were returned.</p>}
        <ul aria-label="Current administrators" className="staff-list">
          {admins.map((member) => {
            const isCurrent = member.clerk_user_id === identity.userId;
            return <li className="staff-row staff-row--admin" key={member.user_id}>
              <div className="staff-meta">
                <strong>{member.display_name}</strong>
                <div>{member.clerk_user_id ? emailByUserId.get(member.clerk_user_id) ?? "Email unavailable" : "Clerk account not linked"}</div>
                <div className="staff-subtle">{member.is_active ? "Active administrator" : "Deactivated"}{isCurrent ? " · Your account" : ""}</div>
              </div>
              {isCurrent ? <p className="staff-subtle">Keep one active administrator account for recovery.</p> : <form action={changeStaffAccessAction}>
                <input name="userId" type="hidden" value={member.user_id} />
                <input name="isActive" type="hidden" value={String(!member.is_active)} />
                <button className={member.is_active ? "button-secondary" : "button-primary"} type="submit">{member.is_active ? "Deactivate access" : "Reactivate access"}</button>
              </form>}
            </li>;
          })}
        </ul>
      </section>

      <section className="admin-content-section" aria-labelledby="pending-admins-title">
        <div className="admin-dashboard__section-heading"><h2 id="pending-admins-title">Pending invitations</h2><p>{pendingInvitations.length} waiting</p></div>
        {clerkUnavailable && <p className="form-message" data-kind="warning" role="status">Clerk could not load invitation details. Existing administrator access is still protected.</p>}
        {!clerkUnavailable && pendingInvitations.length === 0 && <p className="editorial-empty">No administrator invitations are waiting for acceptance.</p>}
        {pendingInvitations.length > 0 && <ul className="staff-list" aria-label="Pending administrator invitations">
          {pendingInvitations.map((invitation) => <li className="staff-row staff-row--admin" key={invitation.id}>
            <div className="staff-meta"><strong>{invitation.email}</strong><div className="staff-subtle">Invited {new Date(invitation.createdAt).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })} · expires after 7 days</div></div>
            <form action={revokeAdminInvitationAction}><input name="invitationId" type="hidden" value={invitation.id} /><button className="button-secondary" type="submit">Revoke invitation</button></form>
          </li>)}
        </ul>}
      </section>

      <p className="staff-subtle">Deactivation blocks dashboard and data access immediately, including existing sessions. An active administrator can reactivate or invite the account again.</p>
    </section>
  );
}
