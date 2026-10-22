# Supabase connection verification

## Current verified status — 22 October 2026

The development project is connected. Real anonymous SELECT queries against all seven application tables succeed, and all eight local migration versions match remote migration history. The public search RPCs and database clock respond, while anonymous private-schema/staff RPC reads are denied. No published records were returned: connected empty states are not proof of published-content rendering or a completed publishing workflow.

The six original migrations were applied on 18 October after fixing pending SQL pagination and function-ownership setup errors. Two forward migrations then corrected hosted Auth-helper access and the validators' schema-version argument type. Database types were generated from the linked schema and wired into the public, server and browser clients. `npm run db:types:linked` regenerates them while requiring the linked project to match the local configuration.

On 22 October the 27 anonymous checks, four read-only non-staff role checks, nine read-only validator checks, and production build passed. Real-user invitation/MFA, editor/admin publishing, recovery, the full pgTAP suite and concurrency acceptance remain pending. No application account was provisioned, no content was published, and the database was not reset or seeded during this setup. The prior 18 October report capture was incomplete; use [the 22 October verification record](verification/SUPABASE_2026-10-22.json) for current results. The historical records below describe the earlier setup stages.

## Recorded result — 18 October 2026

The application already has separate anonymous public, browser Auth, and request-bound staff clients. Six versioned migrations define public snapshots, private revisions, RLS/grants, MFA/role checks and publishing RPCs. These source files do not prove a deployed connection.

At inspection, only `.env.example` existed; neither the shell nor a local environment file supplied the Supabase URL/publishable key or `SITE_URL`. No linked CLI project or Docker/Podman runtime was found. `npm run db:check` reported `not_attempted_configuration_blocked`. No live table query, deployed migration history, populated public content, draft denial or authenticated staff acceptance could be verified. No migration, seed, reset or policy change was executed.

### Follow-up after local configuration was saved

The user subsequently created and populated `.env.local`. The read-only check now reports valid URL/key configuration and a present `SITE_URL`. Requests reach the project's Data API, but all seven application tables return `PGRST205` (404) and required public/staff RPCs return `PGRST202` (404). This indicates missing/unavailable schema or API cache entries, rather than a network timeout or an observed permission error. No application-table SELECT succeeded, so live application database connectivity remains **not verified**. The project's earlier dashboard screenshot also showed no migrations; authoritative migration history still needs an operator session.

Private-schema requests returned `PGRST106` (schema not exposed). This is only a schema-exposure check, not proof that private tables exist or that staff/draft policies work. There is no linked CLI project, Supabase MCP tool, process operator token or database password available to this task. No migrations were applied and no database was reset or seeded. Next step: the project owner authenticates the local CLI, then the intended project can be linked, migration history inspected, and only reviewed missing migrations applied before rerunning the live read checks.

## Configure an existing development/staging project

1. Copy `.env.example` to `.env.local` at the repository root; preserve an existing local file if one has since been created.
2. Set `NEXT_PUBLIC_SUPABASE_URL` to that project's API origin and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to its publishable key. A local/legacy `anon` key is also supported. Neither field may contain a secret/service-role key or a user's session token.
3. Set `SITE_URL=http://localhost:3000` for local development. Use the approved HTTPS website origin for production. This value configures canonical/callback origins; it is not the database URL.
4. Leave `SUPABASE_SECRET_KEY` empty. It remains server-only and reserved for the later isolated media subsystem; it is never a substitute for a user session or missing public grants.
5. Restart `npm run dev`. For a production build, set the correct environment before building: Next.js embeds `NEXT_PUBLIC_*` values into browser code at build time.

Local env files are ignored by `.gitignore`; `.env.example` retains empty placeholders. Do not paste credentials, database passwords, staff tokens or private drafts into logs/chat. The checkout currently has no Git metadata; initialize/source-control ownership separately when authorized.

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

1. Review the six existing SQL files in `supabase/migrations/` in timestamp order and verify the intended target/project backup.
2. Authenticate the Supabase CLI locally and link the intended project using its project reference. Keep CLI/operator credentials in its secure local storage, outside the application and source control.
3. Inspect `npx supabase migration list --linked` and the read-only `supabase/verification/connection-audit.sql` in that project's SQL editor. The SQL reads migration versions, public/private grants, public RLS policies and RPC execution permissions; it does not read private content.
4. Compare remote and local versions, investigate drift/conflicts, and inspect `npx supabase db push --linked --dry-run` before applying anything. Apply only reviewed pending migrations using `npx supabase db push --linked` once the target and compatibility are established. Do not manually replay already-applied migrations or repair migration history without investigating the mismatch.
5. Do **not** reset the existing database, run `seed.sql` on hosted data, enable broad grants, expose `private`, disable RLS, or use `--include-seed` to make pages look populated.
6. Rerun the read-only check and compare migration history afterward. Regenerate database types with `npm run db:types:linked` for the matching linked development project or `npm run db:types` for local Supabase. The type file is now generated from the reviewed hosted schema; do not hand-edit it.

## Remaining authenticated and content acceptance

Follow `AUTH_SETUP.md` to disable public signup, configure exact callback allowlists, invite/provision approved test staff and enroll TOTP. For local navigation consistently use the `SITE_URL` hostname. Confirm both local callback hosts only if both are used.

In a separate disposable local test runtime, run the existing pgTAP suite with `npm run db:test` after migrations. Do not reset an existing database for this task. If a fresh test database is needed, create it separately; local Supabase requires a Docker-compatible runtime. Fixtures and role simulations are for the isolated test environment only.

Required actual journeys: ordinary signed-in non-staff denied; inactive staff denied; AAL1 restricted to onboarding; AAL2 editor can draft/submit but cannot approve/publish/change settings or roles; AAL2 administrator can review/publish; draft changes leave the last approved public snapshot intact. Confirm public pages with known published records, private draft/evidence denial through direct requests, and the editor → submit → admin review → publish → anonymous reader journey. A publishable key alone cannot prove these sessions or workflows. Do not request staff passwords or tokens in chat or remove MFA for testing.

Application checks: `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run build`. Unit transport simulations check diagnostic behavior; they are explicitly not live database evidence.

The 18 October application checks passed (37 unit tests, lint, strict typecheck and production build). A temporary production server returned HTTP 200 for Home/Contact/Clubs/Events/Notices/login in the unconfigured state; `/admin` and `/admin/settings` returned 307 to `/admin/login` with private/no-store headers. This does not establish authenticated or populated-content acceptance. `npm audit` also reported five high-severity findings in the existing ESLint tooling dependency chain; no forced dependency downgrade was applied. They require separate dependency review and are not evidence of a Supabase connection failure.

## Official references

- [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)
- [Supabase SSR clients](https://supabase.com/docs/guides/auth/server-side/creating-a-client)
- [Supabase row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Supabase CLI](https://supabase.com/docs/reference/cli/supabase-migration-list)
- Next.js environment loading is documented in the installed `node_modules/next/dist/docs/01-app/02-guides/environment-variables.md`.


## Milestone 8 audit update — 22 October 2026

See [milestone-8-completion.md](milestone-8-completion.md) for the latest evidence, which supersedes earlier unconfigured/test-not-run statements. Eleven migration versions are applied, generated types refreshed and 248 hosted rollback-only assertions pass. No fictional snapshots/accounts or pgTAP extension remain after testing. Real provider invitation/MFA and authenticated browser acceptance, supplied settings publication, fresh local replay and simultaneous transactions remain blocked as described there.
