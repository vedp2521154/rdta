import type { Metadata } from "next";
import Link from "next/link";
import { changeStaffAccessAction } from "@/lib/auth/actions";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { listStaffAccess } from "@/lib/data/admin/staff-access";
import { getAuthenticatedConvexServerClient } from "@/lib/convex/server";
import { api } from "../../../../../convex/_generated/api";
import { z } from "zod";

export const metadata: Metadata = { title: "Staff access" };

const RESULT_MESSAGES: Record<string, string> = {
  updated: "Staff access was updated.",
  "last-admin": "The last active administrator cannot be disabled or demoted.",
  "not-found": "That account is not provisioned as staff.",
  invalid: "The submitted staff access change was invalid.",
  unavailable: "Staff access is temporarily unavailable.",
  failed: "The access change was denied. Check the account and try again.",
  "self-change": "Use another administrator account to change your own access.",
};

const VisitorAccounts = z.array(z.object({ userId: z.string(), displayName: z.string().nullable(), createdAt: z.number() }));

export default async function StaffManagementPage({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const { identity } = await requireStaffCapability("staff:manage");
  const params = await searchParams;
  let staffList: Awaited<ReturnType<typeof listStaffAccess>> = [];
  let failed = false;
  try { staffList = await listStaffAccess(); } catch { failed = true; }
  const convex = await getAuthenticatedConvexServerClient();
  let visitorAccounts: z.infer<typeof VisitorAccounts> = [];
  if (convex) {
    try { visitorAccounts = VisitorAccounts.parse(await convex.query(api.staff.listVisitorAccounts, {})); } catch { /* empty list is shown with a message */ }
  }
  const resultMessage = params.result ? RESULT_MESSAGES[params.result] : undefined;

  return (
    <section aria-labelledby="staff-title" className="panel">
      <p className="eyebrow">Administrator capability</p>
      <h1 id="staff-title">Staff access</h1>
      <p className="link-list"><Link href="/admin">Return to dashboard</Link></p>
      <p className="intro-copy">Staff members create their username and passkey themselves. After their account appears below, an administrator confirms the person, records their name and grants the approved role.</p>
      {resultMessage && <p className="form-message" data-kind={params.result === "updated" ? "success" : "error"} role="status">{resultMessage}</p>}
      {failed && <p className="form-message" data-kind="error" role="alert">The staff list could not be loaded. Refresh the page or contact the technical maintainer.</p>}
      {!failed && staffList.length === 0 && <p>No provisioned staff accounts are available yet.</p>}
      <div className="admin-review-panel">
        <h2>Grant access to a new staff account</h2>
        <p className="staff-subtle">Ask the approved staff member to create a passkey account at <Link href="/admin/login">staff sign in</Link>. Confirm their account ID with them before granting a role.</p>
        {visitorAccounts.length === 0 ? <p>No unassigned accounts are waiting for staff access.</p> : <ul className="staff-list">
          {visitorAccounts.map((account) => <li className="staff-row" key={account.userId}>
            <div className="staff-meta"><strong>{account.displayName || "New passkey account"}</strong><div className="staff-subtle">Account ID: <code>{account.userId}</code></div><div className="staff-subtle">Created {new Date(account.createdAt).toLocaleDateString("en-IN")}</div></div>
            <form action={changeStaffAccessAction}>
              <input name="userId" type="hidden" value={account.userId} />
              <label className="form-field"><span>Staff member name</span><input autoComplete="name" className="form-control" maxLength={120} minLength={2} name="displayName" required /></label>
              <label className="form-field"><span>Approved access</span><select className="form-control" defaultValue="editor" name="role"><option value="editor">Editor</option><option value="admin">Administrator</option></select></label>
              <input name="isActive" type="hidden" value="true" />
              <button className="button-primary" type="submit">Grant and activate access</button>
            </form>
          </li>)}
        </ul>}
      </div>
      <ul aria-label="Provisioned staff accounts" className="staff-list">
        {staffList.map((member) => (
          <li className="staff-row" key={member.user_id}>
            <div className="staff-meta">
              <strong>{member.display_name}</strong>
              <div className="staff-subtle">Auth user ID: <code>{member.user_id}</code></div>
              <div className="staff-subtle">{member.is_active ? "Active" : "Inactive"}</div>
            </div>
            {member.user_id === identity.userId ? (
              <p className="staff-subtle">Current account · change access using another administrator account.</p>
            ) : (
              <form action={changeStaffAccessAction}>
                <input name="userId" type="hidden" value={member.user_id} />
                <label className="form-field">
                  <span>Role</span>
                  <select className="form-control" defaultValue={member.role} name="role">
                    <option value="editor">Editor</option>
                    <option value="admin">Administrator</option>
                  </select>
                </label>
                <label className="form-field">
                  <span>Account</span>
                  <select className="form-control" defaultValue={String(member.is_active)} name="isActive">
                    <option value="true">Active</option>
                    <option value="false">Inactive</option>
                  </select>
                </label>
                <button className="button-primary" type="submit">Save access</button>
              </form>
            )}
          </li>
        ))}
      </ul>
      <p className="staff-subtle">This page never shows authentication factors, passwords, invitation tokens, or private editorial records. The database contract prevents administrators from changing their own role and protects the last active administrator.</p>
    </section>
  );
}
