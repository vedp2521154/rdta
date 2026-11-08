"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createBrowserClient } from "@supabase/ssr";
import { safeReturnPath } from "@/lib/auth/return-path";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import type { Database } from "@/types/database.types";

type Status = "working" | "failed";

export function AuthFragmentHandler() {
  const started = useRef(false);
  const [status, setStatus] = useState<Status>("working");

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const accessToken = fragment.get("access_token");
    const refreshToken = fragment.get("refresh_token");
    const flowType = fragment.get("type");
    const hasError = fragment.has("error") || fragment.has("error_description");
    const next = safeReturnPath(new URLSearchParams(window.location.search).get("next"), "/admin/recovery");

    // Remove one-time tokens from the visible URL/history before processing.
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);

    const establishSession = async () => {
      if (!accessToken || !refreshToken || !["recovery", "invite"].includes(flowType ?? "") || hasError) {
        setStatus("failed");
        return;
      }

      const config = getSupabasePublicConfig();
      if (!config) {
        setStatus("failed");
        return;
      }

      try {
        const client = createBrowserClient<Database>(config.url, config.key, {
          auth: { detectSessionInUrl: false, flowType: "implicit" },
        });
        const { error } = await client.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
        if (error) {
          setStatus("failed");
          return;
        }

        // Full navigation makes the SSR request observe the newly written auth cookies.
        window.location.replace(next);
      } catch {
        setStatus("failed");
      }
    };

    void establishSession();
  }, []);

  return (
    <main className="auth-shell">
      <section className="auth-card" aria-labelledby="auth-session-title" aria-live="polite">
        <p className="eyebrow">STAFF ACCESS</p>
        <h1 id="auth-session-title">{status === "working" ? "Completing secure sign in" : "Staff sign in"}</h1>
        {status === "working" ? (
          <p className="staff-subtle">Please wait while the secure link is checked.</p>
        ) : (
          <>
            <p className="form-message" data-kind="error" role="alert">
              That invitation or recovery link is invalid, expired, or already used. Request a fresh link from the association administrator.
            </p>
            <Link className="button button-primary auth-submit" href="/admin/login">Return to staff sign in</Link>
          </>
        )}
      </section>
    </main>
  );
}
