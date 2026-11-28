"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  useSignInWithUsernamePasskey,
  type SignInWithUsernamePasskeyResult,
  type UsernamePasskeyAutofillError,
} from "@convex-dev/auth/methods/username-passkey/react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";

type PasskeyLoginError =
  | Extract<SignInWithUsernamePasskeyResult, { status: "error" }>["userError"]
  | UsernamePasskeyAutofillError;

function errorMessage(error: PasskeyLoginError): string | null {
  switch (error.error) {
    case "ALREADY_PENDING": return null;
    case "USERNAME_TOO_SHORT": return `Username must be at least ${error.minimumLength} characters.`;
    case "USERNAME_TOO_LONG": return `Username must be at most ${error.maximumLength} characters.`;
    case "USERNAME_HAS_SURROUNDING_WHITESPACE": return "Username cannot start or end with a space.";
    case "USERNAME_HAS_INVALID_CHARACTERS": return "Username contains characters that are not allowed.";
    case "USERNAME_TAKEN": return "That username was just claimed. Try signing in again.";
    case "CHALLENGE_EXPIRED": return "The passkey request expired. Please try again.";
    case "UNKNOWN_CREDENTIAL": return "This passkey is not registered for that username.";
    case "PROTOCOL_ERROR": return "The passkey could not be verified. Try again or contact the site maintainer.";
    case "PASSKEY_ALREADY_REGISTERED": return "This device already has a passkey for the site. Try signing in instead.";
    case "CEREMONY_ABORTED": return "Passkey sign-in was cancelled.";
    case "WEBAUTHN_UNSUPPORTED": return "This browser or device does not support passkeys.";
    case "OTHER_ERROR": return "Passkey sign-in could not be completed. Please try again.";
    default: error satisfies never; return "Passkey sign-in could not be completed.";
  }
}

function initialAdminErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (message.includes("invalid_setup_code")) return "The setup code did not match this Convex deployment. Copy only the value after RDTA_INITIAL_ADMIN_SETUP_CODE= in .env.local, without quotes or spaces.";
  if (message.includes("initial_admin_already_claimed")) return "The first administrator has already been set up. Ask that administrator to grant this account staff access.";
  if (message.includes("not_authenticated")) return "Your passkey session expired. Sign in again, then retry the setup.";
  if (message.includes("invalid_display_name")) return "Enter a name with 2–120 characters.";
  return "Admin setup could not be completed. Refresh the page and try again.";
}

export function ConvexPasskeyLoginForm({ initiallySignedIn = false, returnTo = "/admin" }: { initiallySignedIn?: boolean; returnTo?: string }) {
  const router = useRouter();
  const { signIn, pending, autofill } = useSignInWithUsernamePasskey(api.auth);
  const claimInitialAdmin = useMutation(api.staff.claimInitialAdmin);
  const access = useQuery(api.staff.myAccess, {});
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [setupCode, setSetupCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);
  const [claimed, setClaimed] = useState(false);

  const signedIn = initiallySignedIn || completed;
  useEffect(() => {
    if (signedIn && access?.role && access.isActive) router.replace(returnTo);
  }, [access, returnTo, router, signedIn]);

  const displayedError = error ?? (autofill.lastError ? errorMessage(autofill.lastError) : null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const result = await signIn({ username });
    if (result.status === "complete") {
      setCompleted(true);
      router.refresh();
      return;
    }
    setError(errorMessage(result.userError));
  }

  async function claimAdmin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setClaimError(null);
    try {
      await claimInitialAdmin({ setupCode: setupCode.trim(), displayName: displayName.trim() });
      setClaimed(true);
      router.refresh();
    } catch (error) {
      setClaimError(initialAdminErrorMessage(error));
    }
  }

  if (signedIn) {
    return <div className="form-stack">
      <p className="form-message" data-kind="success" role="status">
        Passkey sign-in succeeded. {claimed ? "This account is now the initial administrator." : "This account has no staff role yet."}
      </p>
      {!claimed && <form action="#" className="form-stack" onSubmit={claimAdmin}>
        <h2>First administrator setup</h2>
        <p className="staff-subtle">Use this only for the first administrator. For this local website, copy only the value after <code>RDTA_INITIAL_ADMIN_SETUP_CODE=</code> in the ignored <code>.env.local</code> file. Do not include quotes or spaces.</p>
        <div className="form-field">
          <label htmlFor="initial-admin-name">Administrator name</label>
          <input autoComplete="name" className="form-control" id="initial-admin-name" maxLength={120} minLength={2} onChange={(event) => setDisplayName(event.target.value)} required value={displayName} />
        </div>
        <div className="form-field">
          <label htmlFor="initial-admin-code">One-time setup code</label>
          <input autoComplete="off" className="form-control" id="initial-admin-code" minLength={32} onChange={(event) => setSetupCode(event.target.value)} required type="password" value={setupCode} />
        </div>
        {claimError && <p className="form-message" data-kind="error" role="alert">{claimError}</p>}
        <button className="button-primary" disabled={!setupCode || displayName.trim().length < 2} type="submit">Claim first admin role</button>
      </form>}
      <p className="staff-subtle">Staff access uses a passkey instead of a password or authenticator code. Accounts without an active staff role must be approved by an administrator.</p>
    </div>;
  }

  return (
    <form action="#" className="form-stack" onSubmit={submit}>
      <div className="form-field">
        <label htmlFor="passkey-username">Staff username</label>
        <input
          autoComplete="username webauthn"
          className="form-control"
          disabled={pending}
          id="passkey-username"
          maxLength={120}
          onChange={(event) => setUsername(event.target.value)}
          required
          value={username}
        />
      </div>
      {displayedError && <p className="form-message" data-kind="error" role="alert">{displayedError}</p>}
      <button className="button-primary" disabled={pending} type="submit">
        {pending ? "Waiting for your passkey…" : "Continue with a passkey"}
      </button>
      <p className="staff-subtle">First use creates a passkey account. Only accounts later assigned an active staff role will be able to open the dashboard.</p>
    </form>
  );
}
