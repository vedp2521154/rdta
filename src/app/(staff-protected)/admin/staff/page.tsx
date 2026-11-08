import type { Metadata } from "next";
import Link from "next/link";
import { changeStaffAccessAction } from "@/lib/auth/actions";
import { requireStaffCapability } from "@/lib/auth/staff-context";
import { listStaffAccess } from "@/lib/data/admin/staff-access";
import { StaffInvitationForm } from "@/components/admin/staff-invitation-form";
import { isSupabaseAuthAdminConfigured } from "@/lib/supabase/auth-admin";

export const metadata: Metadata = { title: "Staff access" };

const RESULT_MESSAGES: Record<string, string> = {
  updated: "Staff access was updated.",
  "last-admin": "The last active administrator cannot be disabled or demoted.",
  "not-found": "That account is not provisioned as staff.",
  invalid: "The submitted staff access change was invalid.",
  unavailable: "Staff access is temporarily unavailable.",
  failed: "The access change was denied. Check the account and try again.",
};

export default async function StaffManagementPage({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const { identity } = await requireStaffCapability("staff:manage");
  const params = await searchParams;
  let staffList: Awaited<ReturnType<typeof listStaffAccess>> = [];
  let failed = false;
  try { staffList = await listStaffAccess(); } catch { failed = true; }
  const resultMessage = params.result ? RESULT_MESSAGES[params.result] : undefined;

  return (
    <section aria-labelledby="staff-title" className="panel">
      <p className="eyebrow">Administrator capability</p>
      <h1 id="staff-title">Staff access</h1>
      <p className="link-list"><Link href="/admin">Return to dashboard</Link></p>
      <p className="intro-copy">Invite approved staff, choose their access level, and deactivate or change access for existing staff accounts.</p>
      {resultMessage && <p className="form-message" data-kind={params.result === "updated" ? "success" : "error"} role="status">{resultMessage}</p>}
      {failed && <p className="form-message" data-kind="error" role="alert">The staff list could not be loaded. Refresh the page or contact the technical maintainer.</p>}
      {!failed && staffList.length === 0 && <p>No provisioned staff accounts are available yet.</p>}
      <StaffInvitationForm enabled={isSupabaseAuthAdminConfigured()} />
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
