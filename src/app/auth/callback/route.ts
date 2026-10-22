import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { safeReturnPath, getSiteOrigin } from "@/lib/auth/return-path";
import { getSupabaseServerClient } from "@/lib/supabase/server";

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>(["invite", "recovery"]);

export async function GET(request: NextRequest) {
  const next = safeReturnPath(request.nextUrl.searchParams.get("next"), "/admin/recovery");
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
    } else if (tokenHash && type && ALLOWED_OTP_TYPES.has(type)) {
      const { error } = await client.auth.verifyOtp({ token_hash: tokenHash, type });
      succeeded = !error;
    }
  }

  const destination = new URL(succeeded ? next : "/admin/login?notice=expired", origin);
  const response = NextResponse.redirect(destination);
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
