# Staff authentication and access setup

This guide covers the invitation-only staff foundation. There is no public signup, in-app invitation endpoint, or production Supabase project configured in this repository. Local full-stack verification needs Docker Desktop or another supported Docker-compatible runtime. Hosted rollback-only database tests are also available; see the dated acceptance note below.

## Required environment values

Copy `.env.example` to `.env.local` and fill only the values required for the environment:

| Variable | Use | Visibility |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase API URL used by the SSR/browser clients and anonymous public client | Public; required for auth/data clients |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key used by those clients | Public; database grants/RLS/RPC checks remain the authorization boundary |
| `SITE_URL` | Canonical origin used to construct invitation and recovery callbacks | Server-only; must be an HTTPS origin in production |
| `SUPABASE_SECRET_KEY` | Reserved for the separate server-only media subsystem in a later milestone | Secret; unused by this milestone and never exposed or reused for account management |

Keep `.env.local` private. The website's public foundation runs without Supabase values; staff sign-in displays a setup message until URL/key values exist.

## Supabase Auth configuration

1. Use a separate Supabase project for local, staging and production. Never give the application production keys in local or preview environments.
2. Keep public signup disabled (`enable_signup = false`). Confirm the equivalent hosted Auth setting is also disabled.
3. Enable email/password sign-in, TOTP enrollment and verification. In this local configuration, TOTP enrollment and verification are enabled under `[auth.mfa.totp]`.
4. Set the provider Site URL to the environment's `SITE_URL`. Allow only the exact `/auth/callback` URL for that environment. Local development permits `http://localhost:3000/auth/callback` and `http://127.0.0.1:3000/auth/callback`; production uses its approved HTTPS host.
5. The callback accepts only the internal `/admin`, `/admin/mfa` and `/admin/recovery` destinations. It ignores arbitrary hosts and rejects unsupported OTP types. Do not add wildcard callback hosts.
6. Set production email delivery to a verified domain/sender, configure SPF/DKIM/DMARC according to the selected provider, and test invitation and recovery delivery, expiration, and redirect behavior. Local Supabase email links can be inspected using its local development mail inbox.

`SITE_URL` is required in production for callback construction. `localhost` is only the development fallback. A malformed or insecure production origin disables callback redirect rather than trusting the incoming Host header.

## Invite and provision staff

Invitations are console-assisted for this MVP. Never create a public signup form or expose a bootstrap-admin HTTP endpoint.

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

1. An association administrator/project owner invites the named person through Supabase's Auth console. Provide only the approved callback URL.
2. A trusted operator verifies the invitee and provisions their Auth UUID/display name as `editor` or `admin` in `private.staff_accounts`, then records a `staff_change` audit row. For account creation, use an operator-reviewed SQL-console transaction following the bootstrap pattern above, with the approved role and an operator record. The `/admin/staff` application screen intentionally changes only already-provisioned staff; it does not invite/create users.
3. The new staff member sets their password and verifies a TOTP factor before using the dashboard. Editors receive the dashboard and future drafting capability; only admins receive staff access management and publishing/settings/evidence capabilities.

Use the smallest operator privilege available, use parameterized SQL or the Supabase console's query editor with reviewed values, and do not copy credentials, factors, invitation tokens, or recovery links into tickets or logs.

## Runtime behavior and role contract

- `src/proxy.ts` refreshes request-bound Supabase sessions on `/admin/*` and `/auth/*`; it is not an authorization gate.
- Server operations use a fresh cookie-bound SSR client and `auth.getClaims()` for signed identity. `getUser()` is used for a fresh provider lookup; `getSession()` data is never treated as verified identity.
- `private.staff_accounts` is authoritative for role/activity. The own-account RPC reveals only the caller's own minimal access row. No route reads staff role from Auth metadata.
- The protected layout and each protected operation check verified identity, active membership, AAL2 and role capability. The database RPCs repeat active-admin/AAL2 checks, so calling them directly cannot elevate a user.
- Editors have `dashboard:access` and `content:draft` capability. Administrators additionally have `content:publish`, `staff:manage`, `settings:manage` and `evidence:read`. Club, settings, event and notice revision operations are implemented through Milestone 8.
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


## 22 October 2026: hosted development setup and remaining invitation step

The development URL/key, live database connection, eleven migrations, role-checked workflows and generated types are verified. Public signup has been disabled on the hosted development project and the two exact local callback URLs are configured. No administrator has been provisioned and no invitation has been sent by the agent. The user has supplied and approved the first administrator identity; a prefilled operator-only bootstrap transaction is stored locally in ignored `supabase/.temp/first-admin-bootstrap.sql`. It refuses missing/unverified invitations, conflicting memberships, or a bootstrap after staff already exist, and is idempotent for the exact existing approved administrator. Never commit that personalized file. The operator must also retain the human approval and responsible operator in the protected operations log.

The Next.js callback supports PKCE codes and allowlisted `invite`/`recovery` token hashes. Console-assisted invitation/recovery emails need server-compatible links:

- [Invite template](../supabase/templates/invite.html)
- [Recovery template](../supabase/templates/recovery.html)

These use `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=invite&next=/admin/recovery` (or `type=recovery`). Do not paste actual token hashes, invitation links, passwords or authenticator secrets into chat/logs. The callback strips these parameters from the final redirect and verifies the provider token before creating a session. See [Supabase email template documentation](https://supabase.com/docs/guides/auth/auth-email-templates).

**Provider blocker observed:** the template update returned HTTP 400: “Email template modification is not available for free tier projects using the default email provider.” No template was applied. The separate, reviewed signup/redirect update did succeed. Unrelated Auth email confirmation, OTP length/frequency, pooler and Storage settings were preserved. Do not push the whole local development config indiscriminately.

Minimum operator sequence:

1. In the development project, configure **Authentication → Email → SMTP settings / Custom SMTP** with a verified sender using provider-controlled credentials. Keep SMTP credentials in Supabase; do not add them to `.env.local` or send them here. If the dashboard uses different labels, use its Email/SMTP configuration section. No paid plan change has been made or authorized.
2. Apply the prepared invitation/recovery templates, keep signup disabled and TOTP enabled, and retain only the two exact approved local callback destinations. Run the local site at port 3000 with the same origin as `SITE_URL`.
3. Through **Authentication → Users → Invite user**, invite the user-approved administrator. The invitee must accept and set their own password privately. A genuine confirmed invitation is required before the personalized bootstrap can be applied. Do not create a fake confirmed user or bypass Auth.
4. A trusted operator runs the reviewed local bootstrap file using the authenticated CLI/SQL console, then confirms the single membership/audit entry. The website media secret is not used.
5. The administrator signs in and personally enrolls/verifies TOTP at `/admin/mfa`. Verify dashboard, editor/admin actions, logout, a fresh AAL2 sign-in and recovery without exposing factor material.
6. At `/admin/settings`, reuse an existing open revision, load the supplied contact profile from the ignored local preparation file, preserve any approved address, and enter the association-approved privacy version. Save, submit, review and publish with that actual AAL2 session. The contact file omits the unconfirmed street address and does not claim privacy policy approval. Verify Contact, footer and Home through the anonymous client afterward.

Credentials or provider account actions cannot be replaced by SQL claim simulations. Settings remain **not published** until the real administrative publication is verified.
