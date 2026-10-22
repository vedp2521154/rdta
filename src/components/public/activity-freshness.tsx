"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// The server remains authoritative for all date transitions. The client only
// asks the server to refresh after the next known boundary.
export function ActivityFreshness({ refreshAt, serverNow }: { refreshAt: string | null; serverNow: number }) {
  const router = useRouter();
  const delay = refreshAt ? Math.max(250, Date.parse(refreshAt) - serverNow + 250) : 60_000;
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") router.refresh(); };
    const timer = window.setTimeout(refresh, Math.min(delay, 60_000));
    const poll = window.setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => { window.clearTimeout(timer); window.clearInterval(poll); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, [delay, router, serverNow]);
  return null;
}
