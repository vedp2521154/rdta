import { NextResponse, type NextRequest } from "next/server";

function home(request: NextRequest) {
  const response = NextResponse.redirect(new URL("/", request.url), 303);
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("Pragma", "no-cache");
  return response;
}

export function GET(request: NextRequest) { return home(request); }
export function POST(request: NextRequest) { return home(request); }
