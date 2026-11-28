# Convex authentication and staff access

**Current implementation:** Convex Auth username + passkey on the RDTA development deployment. Supabase passwords, MFA factors and active sessions were not migrated. The Supabase source remains unchanged for rollback, but the website no longer uses it for sign-in or authorization.

## Local setup

1. Install dependencies with `npm ci`.
2. Run `npm run convex:dev`, sign in to Convex if asked and select the RDTA development deployment. This syncs Convex functions and provides `NEXT_PUBLIC_CONVEX_URL` in the ignored `.env.local`.
3. In another terminal run `npm run dev` and open `/admin/login`.
4. For local passkeys, the Convex deployment must have `PASSKEY_RP_ID=localhost` and `PASSKEY_ORIGIN=http://localhost:3000`.

The existing local setup code is in the ignored `.env.local` value `RDTA_INITIAL_ADMIN_SETUP_CODE`. The matching Convex deployment setting is named `INITIAL_ADMIN_SETUP_CODE`. Do not commit, paste into chat, or log either value.

## First administrator bootstrap

1. The intended first administrator opens `/admin/login`, enters a unique username and registers a passkey on a device or password manager they control.
2. After passkey sign-in, they enter their display name and the one-time setup code from the ignored local environment file.
3. Convex grants the admin role only if the setup code matches, no bootstrap claim exists and no active administrator already exists. The function writes a staff audit record and a one-time `adminBootstrapClaims` row.
4. The first administrator provisions at least one backup administrator before relying on this account for production access.
5. After confirming the backup admin can sign in and has access, remove `INITIAL_ADMIN_SETUP_CODE` from the Convex deployment. The recorded bootstrap claim also prevents another first-admin claim.

The bootstrap code is a deployment secret. Only share it out-of-band with the nominated admin. The setup flow does not ask for or expose a password, email address or TOTP secret.

## Add editors and administrators

1. Each person creates an account from `/admin/login` or `/member/sign-in` and registers a passkey.
2. An active admin opens `/admin/staff`, finds the visitor account, gives it an approved display name and assigns `editor` or `admin`.
3. Editors may access the dashboard and prepare content drafts. Admins may also review/publish content, manage staff and edit site settings.
4. To remove access, an admin deactivates the staff account. Convex prevents an administrator from removing their own access and prevents deactivating/demoting the last active admin.

Account creation never grants staff privileges. Visitors cannot read staff lists or protected editorial records. A signed-in visitor can only see the public visitor area unless an admin assigns an active role.

## Passkey domain configuration

Passkey settings are stored in Convex deployment variables:

| Setting | Local value | Production value |
|---|---|---|
| `PASSKEY_RP_ID` | `localhost` | The association's final domain hostname, without scheme or path |
| `PASSKEY_ORIGIN` | `http://localhost:3000` | The exact HTTPS origin users will visit |
| `INITIAL_ADMIN_SETUP_CODE` | Existing one-time development code | Separate high-entropy code for first production bootstrap; remove after backup admins are confirmed |

Do not reuse local setup values in production. A passkey registered for `localhost` cannot sign in on the production domain. Production configuration and sign-in still need a real-device acceptance check after the domain is selected.

## Recovery and MFA limits

This implementation uses device passkeys as its sign-in method and has no separate auth provider. It has no separate TOTP factor, email invite, email-based recovery or admin self-service passkey reset. Do not describe it as TOTP MFA. The device may require local PIN/biometric verification, depending on its passkey provider; that verification is not a second server-managed factor.

Before launch, each named administrator should register passkeys on at least two association-approved devices or password managers and verify both. Keep an active backup admin. If all admins lose access, the one-time claim cannot be repeated after its row exists; recovery requires a reviewed Convex operator process and must not be implemented as a public reset route.

## Authorization implementation

- Convex Auth resolves the signed-in user through `getAuthUserId`.
- Staff roles and active status are stored on Convex `users` records; they are not read from user-editable profile metadata.
- Public functions that change content call the Convex staff capability checks. Editors can draft; admin-only operations check publishing, staff and settings capabilities.
- Server-rendered admin reads use a request-authenticated Convex client. The Next.js proxy refreshes the Convex Auth session; route and data functions still check the user and role.
- Staff and visitor sign-out use the Convex Auth handler at `POST /auth/signout`.
- Legacy `/auth/callback` requests redirect to the current staff or visitor sign-in. A previous Supabase email link cannot create a Convex session.

See [Convex migration status](CONVEX_MIGRATION.md) for the imported account/profile limitations and deployment record.
