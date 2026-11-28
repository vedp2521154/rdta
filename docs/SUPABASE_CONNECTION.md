# Supabase connection verification

## Current verified status — 27 November 2026

The original linked project `zsbdylvhylwzzowpllia` is back online. On 26 November the CLI initially reported `INACTIVE` and its API hostname did not resolve. The Dashboard later showed `Healthy`, DNS resolved, and Auth health returned HTTP 200. The Supabase plugin connection had no access to this project. The linked CLI and signed-in Dashboard verified it.

The read-only connection check passed its public reads and anonymous denial probes again on 27 November. The linked development website shows one published site settings profile, three active club profiles, fifteen achievements and eight completed events. A signed-in administrator used the review workflow to publish the Press Club profile, the 2025 B. K. Birla overall title and the 2026 Srinagar team result. These checks cover the development environment. Repeat the staff permission checks for the release environment.

On 26 November, the migration list matched all 27 local versions in the handover worktree. The latest applied migration is `20261126124000_review_gallery_publication.sql`. The last recorded advisor results are dated 8 November. Recheck advisors and the staff permission matrix before release.

See the readiness audit for the current launch requirements. [Readiness audit](AGENCY_READINESS.md)

## Recorded result — 18 October 2026

The application already has separate anonymous public, browser Auth, and request-bound staff clients. Six versioned migrations define public snapshots, private revisions, RLS/grants, MFA/role checks and publishing RPCs. These source files do not prove a deployed connection.

At inspection, only `.env.example` existed; neither the shell nor a local environment file supplied the Supabase URL/publishable key or `SITE_URL`. No linked CLI project or Docker/Podman runtime was found. `npm run db:check` reported `not_attempted_configuration_blocked`. No live table query, deployed migration history, populated public content, draft denial or authenticated staff acceptance could be verified. No migration, seed, reset or policy change was executed.

### Follow-up after local configuration was saved

The user subsequently created and populated `.env.local`. At that earlier point, requests reached the project's Data API but all seven application tables returned `PGRST205` (404) and required public/staff RPCs returned `PGRST202` (404). This was resolved by later schema setup and migrations; the 8 November status above is authoritative.

Private-schema requests returned `PGRST106` (schema not exposed). This was only a schema-exposure check, not proof that private tables exist or that staff/draft policies work. The linked project is now available to the CLI and Supabase tools; no database reset or hosted seed was performed during the current content work.

## Configure an existing development/staging project

1. Copy `.env.example` to `.env.local` at the repository root; preserve an existing local file if one has since been created.
2. Set `NEXT_PUBLIC_SUPABASE_URL` to that project's API origin and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to its publishable key. A local/legacy `anon` key is also supported. Neither field may contain a secret/service-role key or a user's session token.
3. Set `SITE_URL=http://localhost:3000` for local development. Use the approved HTTPS website origin for production. This value configures canonical/callback origins; it is not the database URL.
4. Leave `SUPABASE_SECRET_KEY` empty until enabling the media workflow. Configure its dedicated server-only key alongside the media migrations for processing, private previews and public derivative delivery.
5. Restart `npm run dev`. For a production build, set the correct environment before building: Next.js embeds `NEXT_PUBLIC_*` values into browser code at build time.

Git ignores local environment files. The committed `.env.example` contains placeholders. Keep credentials, database passwords and staff tokens in the environment that uses them.

All clients share URL/key validation. `next.config.ts` rejects invalid or privileged public configuration before a build/dev startup can embed it into browser bundles; its error contains only fixed issue codes. Missing values still permit the foundation's unavailable/setup states. This key-type check is not provider authentication and does not prove connectivity.

## Read-only connection check

```powershell
npm run db:check
# Load production-mode environment files instead:
npm run db:check -- --production
```

The command uses Next.js environment loading and a stateless anonymous client. It sends only GET requests, disables caching, refuses redirects, bounds requests with timeouts and never prints URLs, keys, raw response bodies, private IDs or exception messages. It does not load staff sessions or use the media secret. It does not create users, sign in, publish, invoke mutation RPCs, seed, migrate, reset or change policies.

Checks include:

- Real SELECT queries against `public.localities`, `site_content`, `clubs`, `events`, `notices`, `achievements` and `media_assets`, including a bounded approved-settings read.
- Club/event/notice public search RPCs and the activity clock, using GET on reviewed read-only functions.
- Queries for unpublished snapshots: any returned row fails verification.
- Private-schema reads with `limit=0`: structured denial is required, without downloading private records.
- Anonymous calls to own-access, staff-list, club-revision-list and settings-read functions: database permission denial is required. A missing function or invalid key does not count as an authorization success.

Exit codes when running the Node script directly: `0` means all limited anonymous checks passed; `1` means a request/response/security check failed; `2` means configuration is missing/invalid or arguments are unsupported. npm on Windows may map a nonzero child status to `1`. An exit of `0` does **not** certify migrations, all RLS policies, staff roles or publication acceptance.

| Result | Interpretation |
|---|---|
| Configuration missing/invalid | No request attempted; fix only the named environment fields |
| `connection_failed` | Network, timeout, gateway, or database-service failure; connectivity not proved by that request |
| `authentication_failed` | Provider rejected the key/JWT; confirm project/key pairing and key status |
| `schema_mismatch` | Table/column/function unavailable or absent from API cache; compare deployed migration history and schema exposure before changing anything |
| `permission_denied` | Database grant/authorization rejection; unexpected for approved public reads, expected for anonymous staff reads |
| Successful empty SELECT | Database connection verified, but no readable content demonstrated; zero rows alone cannot prove RLS |
| `published_rows_read` | At least one public record was actually read; verify page rendering and its approved fields separately |

`siteUrlPresent` records presence only; callback correctness and provider allowlists still require the Auth checks below. Private-schema denial is limited evidence, not proof of every grant or Storage policy. Negative unpublished queries need known unpublished fixtures and catalog tests to rule out vacuous success.

## Inspect and apply only missing migrations

The application publishable key cannot read authoritative migration history or deploy schema changes. A project owner must provide an authorized operator session for the **same** development/staging project. Do not infer migration completion from a successful SELECT or bypass RLS with the media secret.

1. Review every checked-in SQL file in `supabase/migrations/` in timestamp order and verify the intended target/project backup.
2. Authenticate the Supabase CLI locally and link the intended project using its project reference. Keep CLI/operator credentials in its secure local storage, outside the application and source control.
3. Inspect `npx supabase migration list --linked` and the read-only `supabase/verification/connection-audit.sql` in that project's SQL editor. The SQL reads migration versions, public/private grants, public RLS policies and RPC execution permissions; it does not read private content.
4. Compare remote and local versions, investigate drift/conflicts, and inspect `npx supabase db push --linked --dry-run` before applying anything. Apply only reviewed pending migrations using `npx supabase db push --linked` once the target and compatibility are established. Do not manually replay already-applied migrations or repair migration history without investigating the mismatch.
5. Do **not** reset the existing database, run `seed.sql` on hosted data, enable broad grants, expose `private`, disable RLS, or use `--include-seed` to make pages look populated.
6. Rerun the read-only check and compare migration history afterward. Regenerate database types with `npm run db:types:linked` for the matching linked development project or `npm run db:types` for local Supabase. The type file is now generated from the reviewed hosted schema; do not hand-edit it.

## Hand over the published database

The migrations install the schema and publishing workflow. The verified profiles, events, achievements and their private review history are stored in the linked Supabase database. Use the local handoff inventory and `RDTA_PUBLIC_CONTENT.json` as the baseline for comparing public facts or re-entering them through the admin workflow. The JSON contains public fields and portable slugs. A project transfer or approved backup separately carries private review history, and Storage files require the handling described below. Refresh the public baseline from the live source immediately before cutover.

1. Confirm the RDTA-owned Supabase organization, the source project, and the target environment with the owner. Record the approved cutover window, database backup or restore point, and separately backed-up Storage files. Keep backups and credentials in association-controlled storage.
2. If RDTA will take over the same project, use the [Supabase Dashboard transfer](https://supabase.com/docs/guides/platform/project-transfer). Review the target organization's billing, plan restrictions, access and integration changes before the source owner confirms the transfer. The project ref, database, Auth accounts and Storage files stay with the project. Verify the new organization and re-authorize organization-scoped tools after the move. [Transfer effects](https://supabase.com/docs/guides/platform/project-transfer/what-changes)
3. If RDTA needs a separate project, first determine which Auth records and private review history it should receive. Rehearse the approved [database migration](https://supabase.com/docs/guides/platform/migrating-within-supabase) in an isolated project. A physical restore copies the whole database and can start jobs or outbound integrations immediately. Inspect those dependencies first and use a reviewed logical restore if they must be filtered or disabled before use. Move approved Storage objects separately, then configure destination keys, Auth redirects, sender and integrations. [Restore scope and limitations](https://supabase.com/docs/guides/platform/clone-project)
4. Run `npm run db:check` against the chosen target and compare its applied migration history to the release checkout. On the target preview, compare the source and destination public slugs and representative facts, including the association contact and maps, both club listings, all Past Events and both pages of Achievements. Review draft and evidence access with actual staff roles. Reconcile any differences before pointing the official website at the target or enabling indexing.
5. Verify login, TOTP and recovery with RDTA's nominated primary and backup accounts before retiring temporary access. If the target is a separate project, retain the source until RDTA accepts the release. If the same project moves organizations, confirm the rollback plan with both owners because Supabase requires a new transfer to move it back.

## Remaining authenticated and content acceptance

Follow `AUTH_SETUP.md` to disable public signup, configure exact callback allowlists, invite/provision approved test staff and enroll TOTP. For local navigation consistently use the `SITE_URL` hostname. Confirm both local callback hosts only if both are used.

In a separate disposable local test runtime, run the existing pgTAP suite with `npm run db:test` after migrations. Do not reset an existing database for this task. If a fresh test database is needed, create it separately; local Supabase requires a Docker-compatible runtime. Fixtures and role simulations are for the isolated test environment only.

Required actual journeys: ordinary signed-in non-staff denied; inactive staff denied; AAL1 restricted to onboarding; AAL2 editor can draft/submit but cannot approve/publish/change settings or roles; AAL2 administrator can review/publish; draft changes leave the last approved public snapshot intact. Confirm public pages with known published records, private draft/evidence denial through direct requests, and the editor → submit → admin review → publish → anonymous reader journey. A publishable key alone cannot prove these sessions or workflows. Do not request staff passwords or tokens in chat or remove MFA for testing.

Application checks: `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run build`. Unit transport simulations check diagnostic behavior; they are explicitly not live database evidence.

The dated application checks above describe the original connection-audit run. For the latest database, application and launch acceptance status, use [AGENCY_READINESS.md](AGENCY_READINESS.md). A local HTTP check or unit test does not establish authenticated or populated-content acceptance.

## Official references

- [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)
- [Supabase SSR clients](https://supabase.com/docs/guides/auth/server-side/creating-a-client)
- [Supabase row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Supabase CLI](https://supabase.com/docs/reference/cli/supabase-migration-list)
- Next.js environment loading is documented in the installed `node_modules/next/dist/docs/01-app/02-guides/environment-variables.md`.


## Current database status

The latest linked development-project verification is summarized in [AGENCY_READINESS.md](AGENCY_READINESS.md). Compare migration history before applying updates; do not reset a linked database or use seed data on hosted environments.
