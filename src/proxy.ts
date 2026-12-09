import { NextResponse, type NextMiddleware, type NextRequest } from "next/server";
import { clerkMiddleware } from "@clerk/nextjs/server";

function noStoreResponse() {
  const response = NextResponse.next();
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Vary", "Cookie");
  return response;
}

const clerkHandler: NextMiddleware = clerkMiddleware((_auth, request) => {
  const path = request.nextUrl.pathname;
  if (!path.startsWith("/admin") && path !== "/api/live-visitors" && path !== "/api/page-visits") return;
  return noStoreResponse();
});

export function proxy(request: NextRequest, event: Parameters<NextMiddleware>[1]) {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || !process.env.CLERK_SECRET_KEY) return noStoreResponse();
  return clerkHandler(request, event);
}

export const config = {
  matcher: ["/admin/:path*", "/api/live-visitors", "/api/page-visits"],
};
