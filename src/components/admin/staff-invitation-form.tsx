"use client";

import { useActionState } from "react";
import { inviteStaffAction, type StaffInvitationState } from "@/lib/auth/staff-invitations";

export function StaffInvitationForm({ enabled }: { enabled: boolean }) {
  const [state, action, pending] = useActionState<StaffInvitationState, FormData>(inviteStaffAction, null);

  return (
    <div className="staff-invitation">
      <h2>Invite a staff member</h2>
      <p className="staff-subtle">Enter the approved name and email. They will receive a private setup invitation and choose their own password.</p>
      {!enabled && <p className="form-message" data-kind="warning" role="status">Add the dedicated server-only Auth key to <code>.env.local</code> and restart the development server to enable invitations.</p>}
      {state?.error && <p className="form-message" data-kind="error" role="alert">{state.error}</p>}
      {state?.warning && <p className="form-message" data-kind="warning" role="alert">{state.warning}</p>}
      {state?.notice && <p className="form-message" data-kind="success" role="status">{state.notice}</p>}
      <form action={action} className="form-stack staff-invitation-form">
        <label className="form-field" htmlFor="staff-display-name">
          <span>Display name</span>
          <input autoComplete="name" className="form-control" id="staff-display-name" maxLength={120} minLength={2} name="displayName" required />
        </label>
        <label className="form-field" htmlFor="staff-email">
          <span>Email address</span>
          <input autoComplete="email" className="form-control" id="staff-email" maxLength={254} name="email" required type="email" />
        </label>
        <label className="form-field" htmlFor="staff-role">
          <span>Access level</span>
          <select className="form-control" defaultValue="editor" id="staff-role" name="role">
            <option value="editor">Editor — prepare and submit content</option>
            <option value="admin">Administrator — manage staff and publish</option>
          </select>
        </label>
        <p className="staff-subtle">Only choose Administrator when the association has approved that responsibility. Every invited staff member must set up MFA before access is granted.</p>
        <button className="button-primary" disabled={!enabled || pending} type="submit">
          {pending ? "Sending invitation…" : "Send staff invitation"}
        </button>
      </form>
    </div>
  );
}
