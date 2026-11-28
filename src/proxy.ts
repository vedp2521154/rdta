import { NextResponse } from "next/server";
import { convexAuthNextjsProxy } from "@/lib/convexAuth";

export const proxy = convexAuthNextjsProxy(async () => {
  const response = NextResponse.next();
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Vary", "Cookie");
  return response;
});

export const config = {
  matcher: ["/admin/:path*", "/member/:path*"],
};
