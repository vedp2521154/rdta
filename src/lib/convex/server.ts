import "server-only";

import { ConvexHttpClient } from "convex/browser";
import { convexAuthNextjsAccessToken } from "@/lib/convexAuth";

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
  if (!url || !/^https:\/\//.test(url)) return null;
  const token = await convexAuthNextjsAccessToken();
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
