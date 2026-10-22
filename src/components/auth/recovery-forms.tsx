"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestRecoveryAction, setPasswordAction, type FormState } from "@/lib/auth/actions";
import { PasswordField } from "@/components/auth/password-field";

export function RecoveryRequestForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(requestRecoveryAction, null);
  return (
    <>
      {state?.error && <p className="form-message" data-kind="error" role="alert">{state.error}</p>}
      {state?.notice && <p className="form-message" data-kind="success" role="status">{state.notice}</p>}
      <form action={action} className="form-stack">
        <div className="form-field">
          <label htmlFor="email">Account email</label>
          <input autoComplete="username" className="form-control" id="email" name="email" required type="email" />
        </div>
        <button className="button-primary" disabled={pending} type="submit">
          {pending ? "Requesting…" : "Send recovery instructions"}
        </button>
      </form>
      <p className="link-list"><Link href="/admin/login">Return to sign in</Link></p>
    </>
  );
}

export function SetPasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(setPasswordAction, null);
  return (
    <>
      {state?.error && <p className="form-message" data-kind="error" role="alert">{state.error}</p>}
      <p className="staff-subtle">Use at least 12 characters. Your password manager and paste are supported.</p>
      <form action={action} className="form-stack">
        <PasswordField autoComplete="new-password" label="New password" minLength={12} />
        <PasswordField autoComplete="new-password" id="confirmation" label="Confirm password" name="confirmation" minLength={12} />
        <button className="button-primary" disabled={pending} type="submit">
          {pending ? "Saving…" : "Set password"}
        </button>
      </form>
    </>
  );
}
