"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signInAction, type FormState } from "@/lib/auth/actions";
import { PasswordField } from "@/components/auth/password-field";

export function LoginForm({ returnTo = "/admin" }: { returnTo?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signInAction, null);
  return (
    <>
      {state?.error && <p className="form-message" data-kind="error" role="alert">{state.error}</p>}
      <form action={action} className="form-stack">
        <input name="returnTo" type="hidden" value={returnTo} />
        <div className="form-field">
          <label htmlFor="email">Email address</label>
          <input autoComplete="username" className="form-control" id="email" name="email" required type="email" />
        </div>
        <PasswordField />
        <button className="button-primary" disabled={pending} type="submit">
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <p className="link-list"><Link href="/admin/recovery">Forgot your password?</Link></p>
    </>
  );
}
