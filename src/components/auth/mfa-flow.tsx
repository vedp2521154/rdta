"use client";

import { useRouter } from "next/navigation";
import Image from "next/image";
import { useEffect, useState, useTransition } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { safeReturnPath } from "@/lib/auth/return-path";

type VerifiedFactor = { id: string; friendly_name?: string | null };
type PendingFactor = { id: string; friendly_name?: string | null };

function authErrorReference(error: { code?: string; status?: number } | null) {
  if (error?.code) return `Supabase code: ${error.code}.`;
  if (error?.status) return `Supabase response: HTTP ${error.status}.`;
  return "No Supabase error code was returned.";
}

export function MfaFlow({ returnTo = "/admin" }: { returnTo?: string }) {
  const router = useRouter();
  const [factors, setFactors] = useState<VerifiedFactor[]>([]);
  const [pendingFactors, setPendingFactors] = useState<PendingFactor[]>([]);
  const [factorId, setFactorId] = useState("");
  const [setup, setSetup] = useState<{ factorId: string; qrCode: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, startTransition] = useTransition();
  const [ready, setReady] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const factor = factors.find((item) => item.id === factorId) ?? null;
  const client = getSupabaseBrowserClient();

  useEffect(() => {
    let cancelled = false;
    async function loadFactors() {
      if (!client) { setReady(true); return; }
      const { data, error: listError } = await client.auth.mfa.listFactors();
      if (cancelled) return;
      if (listError) {
        setError(`Could not load authenticator status. ${authErrorReference(listError)} Refresh the page or contact the site administrator.`);
        setLoadFailed(true);
      }
      else {
        const verified = data.totp;
        setFactors(verified.map((item) => ({ id: item.id, friendly_name: item.friendly_name })));
        setFactorId(verified[0]?.id ?? "");
        // `data.totp` contains verified factors only; `data.all` includes pending ones.
        setPendingFactors(data.all
          .filter((item) => item.factor_type === "totp" && item.status === "unverified")
          .map((item) => ({ id: item.id, friendly_name: item.friendly_name })));
      }
      setReady(true);
    }
    void loadFactors();
    return () => { cancelled = true; };
  }, [client]);

  function beginEnrollment() {
    setError("");
    startTransition(async () => {
      if (!client) { setError("Staff authentication is not configured."); return; }
      const { data, error: enrollError } = await client.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "RDTA staff authenticator",
      });
      if (enrollError || data.type !== "totp") {
        setError(`Authenticator setup could not start. ${authErrorReference(enrollError)} Contact the site administrator if it continues.`);
        return;
      }
      setSetup({ factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret });
    });
  }

  function discardPendingFactor(pendingFactorId: string) {
    setError("");
    startTransition(async () => {
      if (!client) { setError("Staff authentication is not configured."); return; }

      const { error: unenrollError } = await client.auth.mfa.unenroll({ factorId: pendingFactorId });
      if (unenrollError) {
        setError(`The unfinished setup could not be removed. ${authErrorReference(unenrollError)} Contact the site administrator if it continues.`);
        return;
      }

      const { data, error: listError } = await client.auth.mfa.listFactors();
      if (listError) {
        setPendingFactors((current) => current.filter((item) => item.id !== pendingFactorId));
        setError(`The unfinished setup was removed, but authenticator status could not be refreshed. ${authErrorReference(listError)} Refresh this page.`);
        return;
      }

      setFactors(data.totp.map((item) => ({ id: item.id, friendly_name: item.friendly_name })));
      setFactorId(data.totp[0]?.id ?? "");
      setPendingFactors(data.all
        .filter((item) => item.factor_type === "totp" && item.status === "unverified")
        .map((item) => ({ id: item.id, friendly_name: item.friendly_name })));
    });
  }

  function verify() {
    setError("");
    startTransition(async () => {
      if (!client || !factorId) return;
      const { error: verifyError } = await client.auth.mfa.challengeAndVerify({ factorId, code });
      if (verifyError) { setError(`That code could not be verified. ${authErrorReference(verifyError)} Check the current code and try again.`); return; }
      router.replace(safeReturnPath(returnTo));
      router.refresh();
    });
  }

  function verifyEnrollment() {
    setError("");
    startTransition(async () => {
      if (!client || !setup) return;
      const { error: verifyError } = await client.auth.mfa.challengeAndVerify({ factorId: setup.factorId, code });
      if (verifyError) { setError(`That code could not be verified. ${authErrorReference(verifyError)} Check the authenticator clock and try again.`); return; }
      router.replace(safeReturnPath(returnTo));
      router.refresh();
    });
  }

  return (
    <div className="form-stack">
      <p className="staff-subtle">Staff access requires an authenticator code. Keep the setup secret private.</p>
      {error && <p className="form-message" data-kind="error" role="alert">{error}</p>}
      {!ready && <p role="status">Checking authenticator…</p>}
      {ready && loadFailed && <p className="form-message" data-kind="warning" role="status">Authenticator setup is temporarily unavailable. Refresh or contact the site administrator.</p>}
      {ready && !client && <p className="form-message" data-kind="warning">Staff authentication is not configured. Contact the site maintainer.</p>}
      {ready && client && !loadFailed && factor && (
        <>
          <p>Enter a current code from an enrolled authenticator.</p>
          {factors.length > 1 && (
            <label className="form-field" htmlFor="factor-id">Authenticator
              <select className="form-control" id="factor-id" onChange={(event) => setFactorId(event.currentTarget.value)} value={factorId}>
                {factors.map((item, index) => <option key={item.id} value={item.id}>{item.friendly_name || `Authenticator ${index + 1}`}</option>)}
              </select>
            </label>
          )}
          <label className="form-field" htmlFor="mfa-code">Six-digit authenticator code
            <input autoComplete="one-time-code" className="form-control" id="mfa-code" inputMode="numeric" maxLength={8} onChange={(event) => setCode(event.target.value.replace(/\s/g, ""))} pattern="[0-9 ]{6,8}" required value={code} />
          </label>
          <button className="button-primary" disabled={busy || code.length < 6} onClick={verify} type="button">{busy ? "Verifying…" : "Verify and continue"}</button>
        </>
      )}
      {ready && client && !loadFailed && !factor && !setup && pendingFactors.length === 0 && (
        <>
          <p>Set up an authenticator app to continue. You will confirm a code before enrollment is complete.</p>
          <button className="button-primary" disabled={busy} onClick={beginEnrollment} type="button">{busy ? "Preparing…" : "Set up authenticator"}</button>
        </>
      )}
      {ready && client && !loadFailed && pendingFactors.length > 0 && !setup && (
        <section className="form-stack" aria-label="Unfinished authenticator setup">
          <p className="form-message" data-kind="warning" role="status">
            An earlier authenticator setup is still pending. It is not active yet. Remove the unfinished setup below, then start again.
          </p>
          {pendingFactors.map((item) => (
            <button className="button-secondary" disabled={busy} key={item.id} onClick={() => discardPendingFactor(item.id)} type="button">
              {busy ? "Removing…" : `Remove unfinished setup${item.friendly_name ? `: ${item.friendly_name}` : ""}`}
            </button>
          ))}
        </section>
      )}
      {setup && (
        <>
          <ol>
            <li>Scan this code with your authenticator app, or enter the setup key manually.</li>
            <li>Enter the current six-digit code to verify enrollment.</li>
          </ol>
          <Image alt="Authenticator app setup QR code" className="qr-image" height={240} src={setup.qrCode.trimEnd()} unoptimized width={240} />
          <div className="form-field">
            <label htmlFor="setup-secret">Manual setup key</label>
            <input className="form-control" id="setup-secret" readOnly value={setup.secret} />
          </div>
          <label className="form-field" htmlFor="enrollment-code">Six-digit authenticator code
            <input autoComplete="one-time-code" className="form-control" id="enrollment-code" inputMode="numeric" maxLength={8} onChange={(event) => setCode(event.target.value.replace(/\s/g, ""))} pattern="[0-9 ]{6,8}" required value={code} />
          </label>
          <button className="button-primary" disabled={busy || code.length < 6} onClick={verifyEnrollment} type="button">{busy ? "Verifying…" : "Verify and finish setup"}</button>
        </>
      )}
    </div>
  );
}
