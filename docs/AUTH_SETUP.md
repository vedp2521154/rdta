# Clerk authentication and administrator access

**Current development status:** Local Clerk sign-in works and the existing administrator is linked to Convex. The development Clerk instance is invite-only. Production has not been changed.

## Development setup

1. Put the Clerk development publishable key and secret key in the ignored `.env.local` as `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY`. Never commit or paste the secret key into chat.
2. Clerk's Convex integration is enabled. It adds the required `aud: "convex"` claim. The Clerk development session also includes the email verification and backend-managed admin role claims used to accept invitations.
3. Convex deployment `acoustic-fly-564` trusts issuer `https://resolved-kodiak-9228.clerk.accounts.dev`.
4. Run `npm run convex:dev`, then run `npm run dev` in a second terminal. Open `/admin/login`.

Clerk CLI setup was blocked by Windows Application Control in this environment. The project is wired to the installed official Clerk Next.js SDK.

## Grant administrator access

- Public sign-up is disabled on the development Clerk instance. The login screen has no general sign-up link.
- An active admin opens `/admin/staff`, enters the person's email, and selects **Invite as administrator**. New users receive a Clerk invitation that expires after 7 days. Accepting that invitation provisions the Convex admin row using Clerk's signed session claims and the verified email.
- If the email already belongs to a verified Clerk account, it is granted access immediately. Existing, unverified email addresses must be verified first.
- `/admin/staff` lists administrators and pending invitations. Admins can revoke pending invitations, deactivate another admin, and reactivate admins. The final active admin cannot be deactivated; an admin cannot deactivate their own account.
- Convex checks the active admin row for every protected query and mutation. Existing editor records are retained but cannot use the dashboard. Invitation metadata can only be changed by Clerk's Backend API, not by the invited user.
- Sign-out clears the Clerk session and returns to the public homepage. Legacy `/auth/signout` requests also redirect to `/`.

## Manage public content

- `/admin/manage` links to every content editor and the add actions for clubs, events, notices, achievements, photos and locations.
- `/admin/settings` edits the homepage headline and introduction, association profile, history, contact information, approved social links and published privacy wording. Changes follow the existing draft and publish workflow.
- Public clubs, events, notices and achievements come from published Convex content. The gallery uses admin-reviewed media.

## Production readiness

Production needs its own Clerk production instance/domain and its own Convex issuer configuration. Apply invite-only access mode and the same `rdta_role`, `rdta_email_verified`, `rdta_email` and `rdta_name` session claims there before deploying this invite flow. Do not point production at the development issuer or use development keys. Clerk's current documentation says MFA is free to use in development but requires a paid plan for production; choose a production authentication plan that meets the association's security requirement before launch.

## Authorization details

- The Next.js staff route groups load Clerk UI/session code; public pages do not load the Clerk provider.
- `src/proxy.ts` runs Clerk middleware for `/admin/*`. Server-side admin reads use a request-authenticated Convex client and the Clerk session token.
- Convex verifies the Clerk issuer and the `convex` audience, then resolves the signed subject to the application `users` row.
- All admin routes and writes require an active administrator row. The Convex mutation also prevents deactivating the final active administrator.
- The legacy `/auth/callback` route cannot create a Clerk session; old visitor callback links go to the public homepage. `/admin/recovery` redirects to Clerk sign-in.

See [the Convex migration record](CONVEX_MIGRATION.md) for copied data and current rollout limits.
