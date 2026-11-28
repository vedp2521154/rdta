"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSignInWithUsernamePasskey, type SignInWithUsernamePasskeyResult, type UsernamePasskeyAutofillError } from "@convex-dev/auth/methods/username-passkey/react";
import { api } from "../../../convex/_generated/api";

type ErrorValue = Extract<SignInWithUsernamePasskeyResult, { status: "error" }>["userError"] | UsernamePasskeyAutofillError;
function message(error: ErrorValue) {
  switch (error.error) {
    case "ALREADY_PENDING": return null;
    case "USERNAME_TOO_SHORT": return `Username must be at least ${error.minimumLength} characters.`;
    case "USERNAME_TOO_LONG": return `Username must be at most ${error.maximumLength} characters.`;
    case "USERNAME_HAS_SURROUNDING_WHITESPACE": return "Username cannot start or end with a space.";
    case "USERNAME_HAS_INVALID_CHARACTERS": return "Username contains characters that are not allowed.";
    case "USERNAME_TAKEN": return "That username is already in use. Sign in with it instead.";
    case "CHALLENGE_EXPIRED": return "The passkey request expired. Try again.";
    case "UNKNOWN_CREDENTIAL": return "No passkey is registered for that username.";
    case "PROTOCOL_ERROR": return "The passkey could not be verified. Try again.";
    case "PASSKEY_ALREADY_REGISTERED": return "This device already has a passkey for that username. Sign in instead.";
    case "CEREMONY_ABORTED": return "Passkey sign-in was cancelled.";
    case "WEBAUTHN_UNSUPPORTED": return "This browser or device does not support passkeys.";
    case "OTHER_ERROR": return "Passkey sign-in could not be completed. Try again.";
    default: error satisfies never; return "Passkey sign-in could not be completed.";
  }
}

export function ConvexVisitorPasskeyForm({ returnTo = "/member" }: { returnTo?: string }) {
  const router = useRouter();
  const { signIn, pending, autofill } = useSignInWithUsernamePasskey(api.auth);
  const [username, setUsername] = useState("");
  const [error, setError] = useState<string | null>(null);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(null);
    const result = await signIn({ username });
    if (result.status === "complete") { router.replace(returnTo); router.refresh(); }
    else setError(message(result.userError));
  }
  const shownError = error ?? (autofill.lastError ? message(autofill.lastError) : null);
  return <form action="#" className="form-stack" onSubmit={submit}>
    <div className="form-field"><label htmlFor="visitor-username">Username</label><input autoComplete="username webauthn" className="form-control" disabled={pending} id="visitor-username" maxLength={120} onChange={(event) => setUsername(event.target.value)} required value={username} /></div>
    {shownError && <p className="form-message" data-kind="error" role="alert">{shownError}</p>}
    <button className="button-primary" disabled={pending} type="submit">{pending ? "Waiting for your passkey…" : "Continue with a passkey"}</button>
    <p className="staff-subtle">First use creates a visitor account. Use the same username and passkey on this device to sign in again.</p>
  </form>;
}
