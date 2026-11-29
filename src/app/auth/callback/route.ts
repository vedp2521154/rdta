import { NextResponse, type NextRequest } from "next/server";

/** Keep old provider callbacks from being mistaken for a Clerk session. */
export function GET(request: NextRequest) {
  const visitorFlow = request.nextUrl.searchParams.get("flow") === "visitor";
  const destination = request.nextUrl.clone();
  destination.pathname = visitorFlow ? "/" : "/admin/login";
  destination.search = visitorFlow ? "" : "notice=legacy-link";
  const response = NextResponse.redirect(destination);
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
