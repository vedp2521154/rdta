import "server-only";

import { ConvexHttpClient } from "convex/browser";
import { auth } from "@clerk/nextjs/server";

let client: ConvexHttpClient | null | undefined;

export function getConvexServerClient(): ConvexHttpClient | null {
  if (client !== undefined) return client;
  const url = process.env.NEXT_PUBLIC_CONVEX_URL?.trim();
  if (!url || !/^https:\/\//.test(url)) return (client = null);
  return (client = new ConvexHttpClient(url));
}

/** Create an isolated, request-authenticated client for staff operations. */
export async function getAuthenticatedConvexServerClient(): Promise<ConvexHttpClient | null> {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL?.trim();
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || !process.env.CLERK_SECRET_KEY) return null;
  if (!url || !/^https:\/\//.test(url)) return null;
  let token: string | null = null;
  try {
    const session = await auth();
    if (!session.userId) return null;
    // The Clerk Convex integration adds the required `aud: "convex"` claim
    // to the regular session token. No custom JWT template is needed here.
    token = await session.getToken();
  } catch {
    return null;
  }
  if (!token) return null;
  const authenticatedClient = new ConvexHttpClient(url);
  authenticatedClient.setAuth(token);
  return authenticatedClient;
}

export async function safeConvexQuery<T>(run: (client: ConvexHttpClient) => Promise<T>): Promise<T | undefined> {
  const convex = getConvexServerClient();
  if (!convex) return undefined;
  try {
    return await run(convex);
  } catch {
    return undefined;
  }
}
