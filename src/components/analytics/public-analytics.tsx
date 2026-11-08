import { Analytics } from "@vercel/analytics/next";
import { isPublicAnalyticsEnabled, sanitizePublicAnalyticsEvent } from "@/lib/analytics/public-analytics";

/** Mounted only in the public route group; private staff/member routes never include it. */
export function PublicAnalytics() {
  if (!isPublicAnalyticsEnabled()) return null;

  return <Analytics mode="production" beforeSend={sanitizePublicAnalyticsEvent} />;
}
