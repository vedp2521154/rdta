# RDTA Website

The Ranchi District Taekwondo Association website is a public information site with a protected, invitation-only staff area. The project includes the Next.js foundation, database schema, MFA-protected staff access, shared Light/Dark/System themes, public information pages, a searchable club directory, controlled editorial revisions, event and notice publishing, and administrator screens for club operations, localities, and approved site settings. Production activity announcements remain unpublished until approved information is supplied.

## Prerequisites and selected versions

- Node.js 22.13.0 or newer; Node.js 24.21.0 is used for setup and verification.
- npm 11; setup used npm 11.19.0. The project uses npm and commits `package-lock.json`.
- Docker Desktop or another Docker-compatible runtime for local Supabase and database/security tests.
- Supabase project URL and publishable key only for auth-enabled development; the public foundation runs without them.

| Package | Pinned version |
|---|---:|
| Next.js | 16.4.0 |
| React / React DOM | 19.3.0 |
| TypeScript | 5.9.3 |
| Tailwind CSS / `@tailwindcss/postcss` | 4.3.3 |
| ESLint / `eslint-config-next` | 10.12.0 / 16.4.0 |
| `@supabase/ssr` | 0.12.7 |
| `@supabase/supabase-js` | 2.117.3 |
| Zod | 4.6.7 |
| Supabase CLI | 2.120.0 (development dependency) |

The site uses the system sans-serif font stack (`Segoe UI`, Arial and platform fallbacks) so no remote font or separately licensed font asset is required.

## Install and run

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The public pages render without Supabase credentials. Public listings show an unavailable state until the anonymous Supabase configuration and read service are available; an actual empty published collection has a separate empty state. Staff sign-in displays a setup message until the Supabase Auth configuration exists.

## Environment configuration

Copy `.env.example` to `.env.local` when using Supabase:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SITE_URL=
SUPABASE_SECRET_KEY=
```

`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are public client configuration, not authorization controls. `SITE_URL` is a validated, server-only canonical origin used to generate allowlisted Auth callback URLs; production requires HTTPS. `SUPABASE_SECRET_KEY` is server-only and reserved for the isolated media subsystem in a later milestone; it is unused by this auth foundation and must never be exposed or reused for account management. Local environment files are ignored by Git; `.env.example` is retained.

See [docs/AUTH_SETUP.md](docs/AUTH_SETUP.md) for local/provider setup, callback allowlists, console-assisted invitations, first-admin provisioning, role capabilities, MFA and recovery. No production Supabase project or email delivery is configured here.

## Commands

```bash
npm run dev          # Next.js development server
npm run lint         # ESLint
npm run typecheck    # Generate current Next.js route types, then strict TypeScript check
npm run test:unit    # Focused auth, theme, club, event/notice rules, and public-content tests
npm run build        # Production build
npm run start        # Serve the last production build
npm run db:start     # Start local Supabase (requires Docker-compatible runtime)
npm run db:reset     # Rebuild only the disposable local database and load synthetic fixtures
npm run db:test      # Run local pgTAP schema, access and integrity tests
npm run db:test:linked # Rollback-only fixtures in the verified rdta-website-dev project
npm run check:routes -- http://localhost:3000 # HTTP statuses, anonymous staff redirects and assets
npm run db:check     # Read-only live connection/public-access probes; never prints credentials
npm run db:types     # Generate Supabase database types from the running local database
npm run db:types:linked # Generate types from the linked project matching local configuration
npm run db:stop      # Stop local Supabase services
```

Run database tests against a fresh local database before treating database-backed milestones as complete. The editor/publish journeys require a configured Supabase project and active test staff accounts at AAL2. `npm run db:types` reads the local database; do not hand-edit `src/types/database.types.ts`. See [docs/DATABASE.md](docs/DATABASE.md) for the current schema and verification status.

For an existing database, follow [Supabase connection verification](docs/SUPABASE_CONNECTION.md): configure `.env.local`, inspect deployed migration history, and run `npm run db:check`. Do not reset existing data. On 22 October, the configured development project's real table reads and all eleven migration versions were verified, including three Milestone 8 forward fixes. Public content is still empty; real staff/MFA/publishing acceptance remains pending. Public configuration validates the key type and URL before constructing a client; invalid/missing values retain the unavailable/setup states.

## Organization

```text
src/app/(public)/              Public routes; club/event/notice (listing) groups isolate loading from 404 details
src/app/(staff-auth)/          Login, MFA, recovery outside the dashboard guard
src/app/(staff-protected)/     Verified AAL2 dashboard, club/event/notice revisions, settings and staff admin
src/app/auth/callback/         Allowlisted provider callback
src/app/(public)/events/[slug]/register/  Fresh server registration gate
src/app/sitemap.ts             Dynamic sitemap of published, unarchived club details
src/components/layout/         Shared public navigation/footer and staff layout pieces
src/components/public/         Breadcrumbs, public directories/details, activity freshness and page states
src/components/admin/          Private club/event/notice revision, review, and site-settings forms
src/components/theme/          Root theme provider and accessible selector
src/components/auth/           Password, recovery and TOTP interaction UI
src/lib/auth/                  Verified identity, capability and action rules
src/lib/data/public/           Server-only anonymous public queries, search and DTO mapping
src/lib/data/admin/            Server-only protected editorial, locality and settings access
src/lib/domain/                Club, activity, contact, schedule and revision validation boundaries
src/lib/supabase/              Separate anonymous, browser and request-bound clients
src/types/                     Generated database type target
supabase/migrations/           Versioned schema and restricted staff/editorial/administration RPCs
supabase/tests/database/       pgTAP foundation, security, directory, editorial, settings and activity tests
tests/unit/                    Focused auth, theme, public content, club, activity and settings tests
docs/                          Setup, database, theme, milestone and source specifications
```

Authentication pages are in a separate route group from the protected dashboard so login and recovery do not inherit the staff redirect guard. Proxy refresh helps update Supabase sessions but is not an authorization boundary; every Server Action and database RPC verifies identity, membership, active state, MFA and role. Editorial reads and previews use private, no-store routes. Draft writes never change public club snapshots; an administrator publication RPC validates and replaces the public snapshot transactionally.

## Pending association decisions

The association name, logo, two phone/WhatsApp numbers, email, social links, and directions URL have been supplied. The logo is stored locally; the supplied contact values are prepared locally; no hosted settings revision or public snapshot exists yet. Publication requires the approved administrator’s AAL2 session and a confirmed privacy version. Confirm the domain, affiliation wording, street address, verified clubs, approved photo/result evidence, public language, and privacy/retention policy. The first administrator identity has been approved by the user; invitation acceptance and MFA remain pending. Name a content owner, backup administrator, recovery contact and technical maintainer. Decide who owns the Supabase organization, production budget, email sender and operator credentials. Those people and addresses must not be fabricated in this project. Production launch also needs a real lost-device runbook, invitation/recovery email tests, database/security tests and verified backup/recovery ownership.

The [15 October UI review](docs/UI_REVIEW.md) records the corrected homepage/navigation defects, full route inventory, before/after screenshots, six-width Light/Dark checks, production HTTP results, and the precise database/authentication/zoom checks still blocked. Start there when continuing the presentation review.

## Specifications and milestones

- [Product requirements](docs/PRD_Ranchi_District_Taekwondo_Association.md)
- [Technical architecture](docs/TECH_ARCHITECTURE_Ranchi_District_Taekwondo_Association.md)
- [Milestones](docs/MILESTONES.md)
- [Authentication setup](docs/AUTH_SETUP.md)
- [Theme tokens and behavior](docs/THEMING.md)

M4 provides the public shell and core informational pages. M5 implements `/clubs` and `/clubs/[slug]`; M6 adds protected club revision review and publication; M7 adds `/admin/clubs`, `/admin/localities`, `/admin/settings`, and approved public settings propagation; M8 adds events and notices at public and protected routes. Application lint, typecheck, unit tests, build, and route smoke checks are recorded in [docs/MILESTONES.md](docs/MILESTONES.md). The hosted development project passes 248 rollback-only pgTAP assertions. Real invitation/MFA/browser publishing and simultaneous transaction acceptance remain blocked; no production events or notices are published. The local seed contains the supplied association contact information in a private, pending site-settings revision for administrator review. Review the milestone document for verification, content approval and ownership status.


## Current Milestone 8 acceptance

See [the completion audit](docs/milestone-8-completion.md) for current evidence and exact blockers; it supersedes older setup notes. The production build, 40 unit tests, 248 rollback-only database assertions, 28 HTTP checks and 32 responsive/theme checks pass. The first administrator still needs a genuine invited provider session and MFA before real settings/content can be published. Supabase rejected custom invitation/recovery email templates on the free default email provider; configure a verified custom SMTP sender privately before applying the prepared templates. No mail credentials belong in application environment files.

The linked database test command refuses projects other than the configured, linked `rdta-website-dev`. It runs fixtures, a temporary pgTAP extension, role simulations and assertions inside transactions ending in `ROLLBACK`; it never resets or persistently seeds the hosted database. It does not substitute for real provider sessions or simultaneous database transactions. Use a disposable local runtime for the latter when available.
