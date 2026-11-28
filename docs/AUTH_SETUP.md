# Staff authentication and access setup

This guide covers invitation-only staff access, first-admin provisioning, in-app invitations for later staff, MFA, recovery and role capabilities. There is no production Supabase credential or provider configuration in source control. Local full-stack verification needs Docker Desktop or another supported Docker-compatible runtime; see [the readiness audit](AGENCY_READINESS.md) for current verification status.

## Required environment values

Copy `.env.example` to `.env.local` and fill only the values required for the environment:

| Variable | Use | Visibility |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase API URL used by the SSR/browser clients and anonymous public client | Public; required for auth/data clients |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key used by those clients | Public; database grants/RLS/RPC checks remain the authorization boundary |
| `SITE_URL` | Canonical origin used to construct invitation and recovery callbacks | Server-only; must be an HTTPS origin in production |
| `SUPABASE_AUTH_ADMIN_KEY` | Auth Admin key used only for protected staff invitations | Server-only secret; never expose in browser code, logs or source control |
| `SUPABASE_SECRET_KEY` | Separate server-only key for Gallery processing and delivery | Secret; never reused for account management |

Keep `.env.local` private. The website's public foundation runs without Supabase values; staff sign-in displays a setup message until URL/key values exist.

## Supabase Auth configuration

1. Use a separate Supabase project for local, staging and production. Never give the application production keys in local or preview environments.
2. Keep staff access invitation-only. Visitor registration is separate and may require hosted Auth sign-up if RDTA chooses to offer it. The local foundation ships with `enable_signup = false`.
3. Enable email/password sign-in, TOTP enrollment and verification. In this local configuration, TOTP enrollment and verification are enabled under `[auth.mfa.totp]`.
4. Set the provider Site URL to the environment's `SITE_URL`. Allow only the exact `/auth/callback` URL for that environment. Local development permits `http://localhost:3000/auth/callback` and `http://127.0.0.1:3000/auth/callback`; production uses its approved HTTPS host.
5. The callback accepts only the internal `/admin`, `/admin/mfa` and `/admin/recovery` destinations. It ignores arbitrary hosts and rejects unsupported OTP types. Do not add wildcard callback hosts.
6. Set production email delivery to a verified domain/sender, configure SPF/DKIM/DMARC according to the selected provider, and test invitation and recovery delivery, expiration, and redirect behavior. Local Supabase email links can be inspected using its local development mail inbox.

`SITE_URL` is required in production for callback construction. `localhost` is only the development fallback. A malformed or insecure production origin disables callback redirect rather than trusting the incoming Host header.

## Invite and provision staff

The first administrator must be invited through Supabase and provisioned through the reviewed operator bootstrap because no in-app administrator exists yet. After that, an active AAL2 administrator can invite staff from `/admin/staff`. The server action checks `staff:manage` and uses `SUPABASE_AUTH_ADMIN_KEY`. Visitor registration never provisions a staff role.

### First administrator

1. The association's named project owner creates and secures the Supabase project, enables TOTP and email delivery, and invites the named first administrator through **Authentication → Users → Invite user**.
2. The invitee follows the callback and sets a unique password. They cannot enter the dashboard yet because no staff role has been provisioned.
3. A trusted project/database owner verifies the person's identity and invitation out of band. Record the approval and operator who performed the bootstrap.
4. In the Supabase SQL editor (or another approved, audited operator session), run a reviewed one-time transaction that inserts the invited Auth UUID into `private.staff_accounts` as active `admin` and appends `private.audit_events` with action `staff_change`. The first bootstrap is an operator-only exception because no application administrator exists yet. Never put the UUID/password in application source or a seed file.
5. The invitee signs in, enrolls and verifies TOTP at `/admin/mfa`, then confirms a fresh AAL2 dashboard sign-in. Name a second recovery owner before production launch.

Operator-only bootstrap template (replace both marked values with the verified invitation details and run only after applying the reviewed migrations):

```sql
begin;

do $provision_first_admin$
declare
  invited_auth_user_id constant uuid := 'REPLACE_WITH_INVITED_AUTH_USER_UUID';
  approved_display_name constant text := 'REPLACE_WITH_APPROVED_STAFF_NAME';
begin
  if not exists (
    select 1 from auth.users as invited
    where invited.id = invited_auth_user_id
      and invited.email_confirmed_at is not null
  ) then
    raise exception 'verified invited Auth user was not found';
  end if;

  insert into private.staff_accounts (auth_user_id, display_name, role, is_active, revoked_at)
  values (invited_auth_user_id, approved_display_name, 'admin', true, null);

  insert into private.audit_events (actor_id, action, changed_fields)
  values (null, 'staff_change', jsonb_build_object(
    'provisioning_method', 'operator_console',
    'target_user_id', invited_auth_user_id,
    'new_role', 'admin',
    'new_is_active', true
  ));
end
$provision_first_admin$;

commit;
```

The bootstrap audit row has a null application actor because no staff administrator exists at that point. Record the responsible project operator and approval in the protected operations log, outside the website. This block is not an app endpoint and must not be committed with real UUID/name values.

Do not use `SUPABASE_SECRET_KEY`, a browser client, user metadata or a signup trigger for this bootstrap.

### Later staff accounts

1. An active administrator with AAL2 opens `/admin/staff`, enters the approved email, display name and role, and sends the invitation. The server validates an allowlisted callback and performs the provider operation through the dedicated Auth Admin client.
2. The invited person follows the provider link, sets their password, and enrolls/verifies a TOTP factor before accessing the dashboard. The invitation operation provisions the matching Auth user and records the staff change.
3. Editors can access the dashboard and draft content. Administrators additionally manage staff, publish content, manage settings and read evidence.

Use the smallest operator privilege available, use parameterized SQL or the Supabase console's query editor with reviewed values, and do not copy credentials, factors, invitation tokens, or recovery links into tickets or logs.

### Transfer the existing RDTA administrator role

1. Have RDTA name its primary and backup administrators. Use each recipient’s own association-controlled email and authenticator. Record who owns the GitHub repository, hosting account, Supabase organization, domain and email sender in the association’s handover record.
2. Configure `SUPABASE_AUTH_ADMIN_KEY`, the canonical callback URL and verified email delivery on the handover deployment. Test invitation and recovery delivery before relying on that deployment for account setup.
3. The active temporary administrator opens **Staff**, enters the first approved email and name, chooses **Administrator**, and sends the invitation. Repeat for the backup account. Each recipient completes setup in their own session.
4. Ask both recipients to sign in again from a fresh browser session and verify MFA. Open **Staff access** and **Official website content** from each account to confirm administrator permissions. Once the primary administrator confirms access, that account can change the temporary account to **Inactive** and select **Save access**. Verify the inactive account is denied dashboard access.
5. For a partial invitation that sent email but failed to provision staff, use the staff form’s reconciliation message and have the technical maintainer resolve the existing account. Keep the working administrator active until the replacement and backup are verified.

## Runtime behavior and role contract

- `src/proxy.ts` refreshes request-bound Supabase sessions on `/admin/*` and `/auth/*`; it is not an authorization gate.
- Server operations use a fresh cookie-bound SSR client and `auth.getClaims()` for signed identity. `getUser()` is used for a fresh provider lookup; `getSession()` data is never treated as verified identity.
- `private.staff_accounts` is authoritative for role/activity. The own-account RPC reveals only the caller's own minimal access row. No route reads staff role from Auth metadata.
- The protected layout and each protected operation check verified identity, active membership, AAL2 and role capability. The database RPCs repeat active-admin/AAL2 checks, so calling them directly cannot elevate a user.
- Editors have `dashboard:access` and `content:draft` capability. Administrators additionally have `content:publish`, `staff:manage`, `settings:manage` and `evidence:read`. These capabilities cover club, site-content, event, notice and achievement revisions.
- Staff/auth/proxy responses are `private, no-store`; public anonymous clients are separate from cookie-bound staff clients.
- Role changes/deactivation use `public.admin_change_staff_access`, which denies self changes, serializes the last-admin check and appends only bounded role/activity audit metadata.

## Password recovery and lost authenticator

Password recovery starts at `/admin/recovery`. The email response is generic to avoid confirming account existence. The callback exchanges only a provider-issued code or allowlisted invite/recovery token type, then accepts an internal route only. A verified recovery session can set a new password; staff still must pass MFA for dashboard access.

For a lost device:

1. The staff member contacts the named recovery owner through a separately verified channel. Do not accept a recovery request solely from the lost email session.
2. Another active AAL2 administrator disables the account in `/admin/staff` while the factor is being reset. This blocks the next protected database operation even if an access token remains valid.
3. A designated Supabase project owner verifies the staff member and uses a trusted, audited operator environment to identify and remove the lost factor with Supabase's supported Auth Admin MFA factor deletion flow. Deleting a verified factor signs the account out of active sessions. The required operator credential stays outside the website, `.env.example`, and routine app code.
4. If password recovery is also needed, the operator confirms the email account is controlled by the staff member, then asks them to use the recovery email flow.
5. After the person sets a password and enrolls/verifies a replacement TOTP factor, another active administrator reactivates the account. Confirm a fresh AAL2 dashboard sign-in and retain only the access-change audit metadata.
6. If the only/last administrator loses access, use the association's named Supabase project owner and provider account recovery. Provision a replacement only through an audited operator database session; do not add a public bootstrap endpoint or weaken MFA.

Supabase currently signs out all active sessions when an operator deletes a verified factor. Recheck provider behavior and the project's available administrative capabilities during incident handling. For an unverified interrupted setup, an operator should remove the pending factor through the provider's supported management path; this app does not expose a self-removal control.

## Verification

```bash
npm run test:unit
npm run db:start
npm run db:reset
npm run db:test
npm run db:types
npm run lint
npm run typecheck
npm run build
```

The local DB/auth tests require the Docker-compatible runtime. Hosted invitation emails, the production callback allowlist and actual account recovery remain operator/provider checks; they are not represented as locally verified until exercised.


## Current status

The Next.js callback supports PKCE codes and allowlisted `invite`/`recovery` token hashes. Invitation and recovery emails need server-compatible links:

- [Invite template](../supabase/templates/invite.html)
- [Recovery template](../supabase/templates/recovery.html)

These use `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=invite&next=/admin/recovery` (or `type=recovery`). Do not paste actual token hashes, invitation links, passwords or authenticator secrets into chat/logs. The callback strips these parameters from the final redirect and verifies the provider token before creating a session. See [Supabase email template documentation](https://supabase.com/docs/guides/auth/auth-email-templates).

As of 8 November 2026, the active administrator has signed in to the AAL2 dashboard and successfully reviewed and published development-site content. Do not repeat the first-admin bootstrap procedure for this account. Earlier recovery attempts displayed “Password recovery is not configured” and a password-update failure; the current environment now contains the required public Supabase settings and `SITE_URL`, but a fresh provider email/recovery/password-update flow still needs a successful end-to-end check. A custom SMTP sender must be configured and verified before relying on invitation or recovery delivery; keep SMTP credentials in Supabase and out of application environment files.

The Supabase Auth settings shown for the linked development project had new sign-ups, anonymous sign-ins and email confirmation enabled. The app implements email visitor sign-in with `shouldCreateUser: true`, but has no visitor-only content yet and does not call Supabase anonymous sign-in. Before production, the association should decide whether open visitor account creation is needed; the baseline recommendation above remains to disable public signup until that use case is approved and its RLS boundaries are verified. Disable anonymous sign-in unless a reviewed application flow needs it. Staff accounts remain invitation-only, and visitor accounts do not grant staff access. See [the launch readiness audit](AGENCY_READINESS.md) for current provider, database and publication blockers.
