"use client";

import { useEffect, useState } from "react";

type LiveVisitorResult = { count: number; capped: boolean };

export function LiveVisitorCount() {
  const [result, setResult] = useState<LiveVisitorResult | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let mounted = true;
    let controller: AbortController | undefined;

    const refresh = async () => {
      controller?.abort();
      const request = new AbortController();
      controller = request;
      try {
        const response = await fetch("/api/live-visitors", { cache: "no-store", signal: request.signal });
        if (!response.ok) throw new Error("Live visitor count is unavailable.");
        const data = await response.json() as LiveVisitorResult;
        if (mounted && Number.isInteger(data.count) && data.count >= 0 && typeof data.capped === "boolean") {
          setResult(data);
          setUnavailable(false);
        } else if (mounted) {
          setUnavailable(true);
        }
      } catch {
        if (mounted && !request.signal.aborted) setUnavailable(true);
      }
    };

    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 2_000);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      mounted = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      controller?.abort();
    };
  }, []);

  const value = result ? `${result.count}${result.capped ? "+" : ""}` : unavailable ? "—" : "…";
  const description = unavailable
    ? "Live count temporarily unavailable"
    : result
      ? "Active sessions on public pages"
      : "Connecting to live activity…";

  return (
    <section aria-label="Live public website visitors" className="admin-live-visitors">
      <div className="admin-live-visitors__copy">
        <p className="eyebrow">Live activity</p>
        <p className="admin-live-visitors__description">{description}</p>
        <small>Updates automatically · each open tab counts as one session</small>
      </div>
      <div className="admin-live-visitors__count" aria-live="polite" aria-atomic="true">
        <span className="admin-live-visitors__dot" aria-hidden="true" />
        <strong>{value}</strong>
        <span>{result?.count === 1 && !result.capped ? "session" : "sessions"}</span>
      </div>
    </section>
  );
}
