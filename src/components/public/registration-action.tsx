"use client";

import { useEffect, useRef, useState } from "react";

export function RegistrationAction({ slug, open, closesAt, serverNow }: { slug: string; open: boolean; closesAt: number | null; serverNow: number }) {
  const [expired, setExpired] = useState(false);
  const baseline = useRef<number | null>(null);
  useEffect(() => {
    baseline.current = performance.now();
    if (!open || closesAt === null) return;
    const remaining = closesAt - serverNow;
    const timer = window.setInterval(() => {
      if (baseline.current !== null && performance.now() - baseline.current >= remaining) setExpired(true);
    }, Math.max(50, Math.min(remaining, 1_000)));
    return () => window.clearInterval(timer);
  }, [open, closesAt, serverNow]);
  // Expiry can only remove the action. A fresh server read is required to open it.
  if (!open || expired) return <p className="registration-closed" role="status">Registration is closed or unavailable.</p>;
  return <a className="button-primary" href={`/events/${encodeURIComponent(slug)}/register`} target="_blank" rel="noopener noreferrer" onClick={event => {
    if (closesAt !== null && baseline.current !== null && serverNow + performance.now() - baseline.current >= closesAt) { event.preventDefault(); setExpired(true); }
  }}>Visit registration site <span aria-hidden="true">↗</span><span className="sr-only"> (opens in a new tab)</span></a>;
}
