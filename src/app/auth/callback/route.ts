import { NextResponse, type NextRequest } from "next/server";

/** Old Supabase email links cannot establish Convex sessions; send users to the current sign-in. */
export function GET(request: NextRequest) {
  const visitorFlow = request.nextUrl.searchParams.get("flow") === "visitor";
  const destination = request.nextUrl.clone();
  destination.pathname = visitorFlow ? "/member/sign-in" : "/admin/login";
  destination.search = "notice=expired";
  const response = NextResponse.redirect(destination);
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
