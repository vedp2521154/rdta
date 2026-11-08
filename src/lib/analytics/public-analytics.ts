import type { BeforeSendEvent } from "@vercel/analytics/next";

type AnalyticsEnvironment = Readonly<Record<string, string | undefined>>;

/** Enable collection only on an explicitly opted-in Vercel production deployment. */
export function isPublicAnalyticsEnabled(env: AnalyticsEnvironment = process.env): boolean {
  return env.VERCEL === "1"
    && env.VERCEL_ENV === "production"
    && env.RDTA_ENABLE_WEB_ANALYTICS === "true";
}

/** Never send query values or fragments to analytics; they can contain private input or tokens. */
export function sanitizePublicAnalyticsEvent(event: BeforeSendEvent): BeforeSendEvent {
  const parsed = new URL(event.url, "https://rdta.invalid");
  const url = parsed.origin === "https://rdta.invalid"
    ? parsed.pathname
    : `${parsed.origin}${parsed.pathname}`;

  return { ...event, url };
}
