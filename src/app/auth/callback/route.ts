import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { safeReturnPath, safeVisitorReturnPath, getSiteOrigin } from "@/lib/auth/return-path";
import { getSupabaseServerClient } from "@/lib/supabase/server";

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>(["invite", "recovery"]);
const ALLOWED_VISITOR_OTP_TYPES = new Set<EmailOtpType>(["email", "magiclink", "signup"]);

export async function GET(request: NextRequest) {
  const visitorFlow = request.nextUrl.searchParams.get("flow") === "visitor";
  const next = visitorFlow
    ? safeVisitorReturnPath(request.nextUrl.searchParams.get("next"))
    : safeReturnPath(request.nextUrl.searchParams.get("next"), "/admin/recovery");
  const origin = getSiteOrigin();
  if (!origin) {
    const response = new NextResponse("Authentication callback is not configured.", { status: 503 });
    response.headers.set("Cache-Control", "private, no-store, max-age=0");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  }
  const client = await getSupabaseServerClient();
  let succeeded = false;

  if (origin && client) {
    const code = request.nextUrl.searchParams.get("code");
    const tokenHash = request.nextUrl.searchParams.get("token_hash");
    const type = request.nextUrl.searchParams.get("type") as EmailOtpType | null;
    if (code) {
      const { error } = await client.auth.exchangeCodeForSession(code);
      succeeded = !error;
    } else if (tokenHash && type && (visitorFlow ? ALLOWED_VISITOR_OTP_TYPES.has(type) : ALLOWED_OTP_TYPES.has(type))) {
      const { error } = await client.auth.verifyOtp({ token_hash: tokenHash, type });
      succeeded = !error;
    }
  }

  const failurePath = visitorFlow ? "/member/sign-in?notice=expired" : "/admin/login?notice=expired";

  // Supabase's default email templates return credentials in the URL fragment.
  // Browsers omit fragments from HTTP requests, so hand staff flows to a page
  // that can safely read the fragment and write the session into SSR cookies.
  // Keep explicit provider errors on the normal failure path.
  const hasProviderError = request.nextUrl.searchParams.has("error") || request.nextUrl.searchParams.has("error_code");
  const hasServerCredential = request.nextUrl.searchParams.has("code") || request.nextUrl.searchParams.has("token_hash");
  if (!visitorFlow && !hasServerCredential && !hasProviderError) {
    const sessionUrl = new URL("/auth/session", origin);
    sessionUrl.searchParams.set("next", next);
    const sessionResponse = NextResponse.redirect(sessionUrl);
    sessionResponse.headers.set("Cache-Control", "private, no-store, max-age=0");
    sessionResponse.headers.set("Pragma", "no-cache");
    sessionResponse.headers.set("Referrer-Policy", "no-referrer");
    return sessionResponse;
  }

  const destination = new URL(succeeded ? next : failurePath, origin);
  const response = NextResponse.redirect(destination);
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
