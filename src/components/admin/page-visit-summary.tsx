"use client";

import { useEffect, useState } from "react";

type PageVisitSummaryData = {
  todayViews: number;
  last7DaysViews: number;
  topPages: Array<{ path: string; views: number }>;
};

const pageLabels: Record<string, string> = {
  "/": "Home",
  "/about": "About RDTA",
  "/achievements": "Achievements",
  "/achievements/[detail]": "Achievement details",
  "/clubs": "Club directory",
  "/clubs/[detail]": "Club details",
  "/contact": "Contact",
  "/events": "Events",
  "/events/[detail]": "Event details",
  "/gallery": "Gallery",
  "/notices": "Notices",
  "/notices/[detail]": "Notice details",
  "/privacy": "Privacy",
};

const numberFormat = new Intl.NumberFormat("en-IN");

export function PageVisitSummary() {
  const [summary, setSummary] = useState<PageVisitSummaryData | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let mounted = true;
    let controller: AbortController | undefined;

    const refresh = async () => {
      controller?.abort();
      const request = new AbortController();
      controller = request;
      try {
        const response = await fetch("/api/page-visits", { cache: "no-store", signal: request.signal });
        if (!response.ok) throw new Error("Page view summary is unavailable.");
        const data = await response.json() as PageVisitSummaryData;
        if (mounted
          && Number.isInteger(data.todayViews) && data.todayViews >= 0
          && Number.isInteger(data.last7DaysViews) && data.last7DaysViews >= 0
          && Array.isArray(data.topPages)
          && data.topPages.every((page) => typeof page.path === "string" && Number.isInteger(page.views) && page.views >= 0)) {
          setSummary(data);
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
    }, 60_000);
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

  const value = (number: number | undefined) => number === undefined ? "—" : numberFormat.format(number);

  return (
    <section aria-labelledby="page-views-title" className="admin-page-views">
      <header className="admin-page-views__header">
        <div>
          <p className="eyebrow">Website reach</p>
          <h2 id="page-views-title">Page visitor activity</h2>
          <p>Anonymous page views from the public website. Repeated views count again.</p>
        </div>
        <span className="admin-page-views__privacy">No names, search text or personal details stored</span>
      </header>

      {unavailable ? <p className="admin-page-views__notice" role="status">Page view totals are temporarily unavailable.</p> : null}

      <div className="admin-page-views__totals" aria-label="Page view totals">
        <div><span>Today · India time</span><strong aria-live="polite">{value(summary?.todayViews)}</strong></div>
        <div><span>Last 7 days</span><strong aria-live="polite">{value(summary?.last7DaysViews)}</strong></div>
      </div>

      <div className="admin-page-views__top">
        <h3>Most viewed pages · last 7 days</h3>
        {summary?.topPages.length ? (
          <ol>
            {summary.topPages.map((page) => <li key={page.path}><span>{pageLabels[page.path] ?? "Public page"}</span><strong>{value(page.views)}</strong></li>)}
          </ol>
        ) : <p>{unavailable ? "Please refresh the dashboard later." : summary ? "No page views recorded yet. Counts start when the updated site goes live." : "Loading page view activity…"}</p>}
      </div>
    </section>
  );
}
