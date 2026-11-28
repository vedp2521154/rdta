import { setupConvexAuthServer } from "@convex-dev/auth/ssr";
import { api } from "../../convex/_generated/api";

const localDevelopmentOrigins = process.env.NODE_ENV === "development"
  ? ["http://localhost:3000", "http://127.0.0.1:3000"]
  : [];
const canonicalSiteOrigin = process.env.SITE_URL?.trim();

export const convexAuthServer = setupConvexAuthServer({
  convexUrl: process.env.NEXT_PUBLIC_CONVEX_URL!,
  allowedOrigins: [
    ...localDevelopmentOrigins,
    ...(canonicalSiteOrigin ? [canonicalSiteOrigin] : []),
  ],
  refreshSession: api.auth.refreshSession,
  signOut: api.auth.signOut,
  signIn: [
    api.auth.finishSignUpWithUsernamePasskey,
    api.auth.finishSignInWithUsernamePasskey,
  ],
  cookieOptions: { secure: process.env.NODE_ENV === "production" },
});
