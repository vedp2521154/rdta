"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { requestMemberCodeAction, verifyMemberCodeAction, type MemberAuthState } from "@/lib/auth/member-actions";

export function MemberSignInForm({ returnTo = "/member" }: { returnTo?: string }) {
  const [requestState, requestAction, requestPending] = useActionState<MemberAuthState, FormData>(requestMemberCodeAction, null);
  const [verifyState, verifyAction, verifyPending] = useActionState<MemberAuthState, FormData>(verifyMemberCodeAction, null);
  const [resendState, resendAction, resendPending] = useActionState<MemberAuthState, FormData>(requestMemberCodeAction, null);
  const [email, setEmail] = useState("");
  const [resendSeconds, setResendSeconds] = useState(0);
  const codeSent = requestState?.status === "sent";

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setTimeout(() => setResendSeconds((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  const requestMessage = !codeSent && requestState?.status === "error" ? requestState.message : null;
  const verifyMessage = verifyState?.status === "error" ? verifyState.message : null;

  return (
    <>
      {!codeSent ? (
        <form action={requestAction} className="form-stack" onSubmit={() => setResendSeconds(60)}>
          <input name="returnTo" type="hidden" value={returnTo} />
          {requestMessage && <p className="form-message" data-kind="error" role="alert">{requestMessage}</p>}
          <div className="form-field">
            <label htmlFor="member-email">Email address</label>
            <input autoComplete="email" className="form-control" id="member-email" name="email" onChange={(event) => setEmail(event.currentTarget.value)} required type="email" value={email} />
          </div>
          <button className="button-primary" disabled={requestPending || resendSeconds > 0} type="submit">
            {requestPending ? "Sending instructions…" : resendSeconds > 0 ? `Try again in ${resendSeconds}s` : "Send sign-in instructions"}
          </button>
          {resendSeconds > 0 && <p className="staff-subtle" role="status">Please wait for the short resend cooldown before trying again.</p>}
          <p className="staff-subtle">An email address is used only for visitor sign-in.</p>
        </form>
      ) : (
        <>
          <p className="form-message" data-kind="success" role="status">{requestState.message}</p>
          {resendState?.status === "error" && <p className="form-message" data-kind="error" role="alert">{resendState.message}</p>}
          {resendState?.status === "sent" && <p className="form-message" data-kind="success" role="status">Fresh instructions were requested. Check your inbox.</p>}
          {verifyMessage && <p className="form-message" data-kind="error" role="alert">{verifyMessage}</p>}
          <form action={verifyAction} className="form-stack">
            <input name="email" type="hidden" value={requestState.email} />
            <input name="returnTo" type="hidden" value={returnTo} />
            <div className="form-field">
              <label htmlFor="member-code">One-time code</label>
              <input autoComplete="one-time-code" className="form-control member-code-input" id="member-code" inputMode="numeric" maxLength={8} name="code" pattern="[0-9]{6,8}" required type="text" />
            </div>
            <button className="button-primary" disabled={verifyPending} type="submit">
              {verifyPending ? "Verifying…" : "Verify code and continue"}
            </button>
          </form>
          <form action={resendAction} className="member-resend-form" onSubmit={() => setResendSeconds(60)}>
            <input name="email" type="hidden" value={requestState.email} />
            <input name="returnTo" type="hidden" value={returnTo} />
            <button className="button-link" disabled={resendPending || resendSeconds > 0} type="submit">
              {resendPending ? "Sending…" : resendSeconds > 0 ? `Resend instructions in ${resendSeconds}s` : "Resend sign-in instructions"}
            </button>
            <Link className="button-link" href={`/member/sign-in?startOver=1&returnTo=${encodeURIComponent(returnTo)}`}>Use a different email address</Link>
          </form>
        </>
      )}
    </>
  );
}
