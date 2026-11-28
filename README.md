# RDTA Website

The Ranchi District Taekwondo Association website is a public information site with protected staff and visitor areas. It includes MFA-protected staff access, invited staff management, a separate visitor email sign-in, public club and achievement directories, event and notice publishing, controlled editorial revisions, approved site settings, and shared Light/Dark/System themes. Production announcements and achievement records remain unpublished until verified and approved.

## Prerequisites and selected versions

- Node.js 22.13.0 or newer; Node.js 24.21.0 is used for setup and verification.
- npm 11; setup used npm 11.19.0. The project uses npm and commits `package-lock.json`.
- Docker Desktop or another Docker-compatible runtime for local Supabase and database/security tests.
- Supabase project URL and publishable key only for auth-enabled development; the public foundation runs without them.

| Package | Pinned version |
|---|---:|
| Next.js | 16.4.6 |
| React / React DOM | 19.3.0 |
| TypeScript | 5.9.3 |
| Tailwind CSS / `@tailwindcss/postcss` | 4.3.3 |
| ESLint / `eslint-config-next` | 10.15.0 / 16.4.6 |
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

Open the [local website](http://localhost:3000) or the [staff sign-in page](http://localhost:3000/admin/login). Keep the development terminal running while using the site. Public pages render without Supabase configuration. Public listings display an unavailable state until the Supabase public configuration and read service are available, and staff sign-in displays a setup message until Auth is configured.

For an auth-enabled preview, fill `.env.local` in the checkout you run and set `SITE_URL=http://localhost:3000`. Use that origin consistently for sign-in and recovery, including in the provider's callback allowlist. If the browser says the site cannot be reached, first confirm that `npm run dev` is still running and serving port 3000. If Next.js chose another port, restart on 3000 or update `SITE_URL` and the provider callback for the port you intend to use. See the [staff authentication setup](docs/AUTH_SETUP.md) for the callback path.

## Environment configuration

Copy `.env.example` to `.env.local` when using Supabase:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SITE_URL=
SITE_INDEXING_ENABLED=
SUPABASE_SECRET_KEY=
SUPABASE_AUTH_ADMIN_KEY=
```

`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are public client configuration, not authorization controls. `SITE_URL` is a validated, server-only canonical origin used to generate allowlisted Auth callback URLs; production requires HTTPS. `SUPABASE_SECRET_KEY` is server-only and reserved for the isolated media subsystem. `SUPABASE_AUTH_ADMIN_KEY` is a separate server-only Supabase secret key used only by the AAL2-protected staff invitation operation; both keys bypass normal row-level security and must never be exposed in browser code or source control. Local environment files are ignored by Git; `.env.example` is retained.

`SITE_INDEXING_ENABLED` defaults to off. Set it to `true` only in a production deployment after the association approves public content and launch readiness. It controls public robots metadata, `robots.txt`, and sitemap output; it cannot grant government status or certification.

## Visitor analytics

Public page-view analytics are opt-in and limited to Vercel production deployments. Local development, Preview, and staff/member routes are excluded; the Vercel project owner must enable Web Analytics and set `RDTA_ENABLE_WEB_ANALYTICS=true` in Production before redeploying. Query strings and fragments are removed before page views are sent. No public visitor counter is rendered.

See [docs/AUTH_SETUP.md](docs/AUTH_SETUP.md) for local/provider setup, callback allowlists, first-admin provisioning, in-app staff invitations, role capabilities, MFA and recovery. Staff invitations require the dedicated Auth Admin key, an approved callback URL and working Supabase email delivery.

## Commands

```bash
npm run dev          # Next.js development server
npm run lint         # ESLint
npm run typecheck    # Generate current Next.js route types, then strict TypeScript check
npm run test:unit    # Auth, access, themes, clubs, activities, achievements, analytics, and settings rules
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

For an existing database, use the connection guide to configure `.env.local`, inspect deployed migration history, and run `npm run db:check`. The linked development site has published content and a verified administrator session has published reviewed revisions. The release environment still needs invitation, recovery, MFA and role checks. The public client validates the key type and URL before connecting. [Supabase connection guide](docs/SUPABASE_CONNECTION.md) · [Release readiness](docs/AGENCY_READINESS.md)

## Organization

```text
src/app/(public)/              Public routes; listing groups isolate loading from 404 details
src/app/(staff-auth)/          Login, MFA, recovery outside the dashboard guard
src/app/(staff-protected)/     Verified AAL2 dashboard, club/event/notice/achievement revisions, settings and staff admin
src/app/(member-auth)/         Visitor sign-in, separate from staff authentication
src/app/(member-protected)/    Server-verified registered visitor area
src/app/auth/callback/         Allowlisted provider callback
src/app/(public)/events/[slug]/register/  Fresh server registration gate
src/app/sitemap.ts             Public page and published detail URLs, gated by production indexing opt-in
src/components/layout/         Shared public navigation/footer and staff layout pieces
src/components/public/         Breadcrumbs, public directories/details, activity freshness and page states
src/components/admin/          Private club/event/notice/achievement revision, review, and site-settings forms
src/components/theme/          Root theme provider and accessible selector
src/components/auth/           Password, recovery, visitor OTP and TOTP interaction UI
src/lib/auth/                  Verified identity, access classes, capability and action rules
src/lib/data/public/           Server-only anonymous public queries, search and DTO mapping
src/lib/data/admin/            Server-only protected editorial, locality and settings access
src/lib/domain/                Club, activity, achievement, contact, schedule and revision validation boundaries
src/lib/supabase/              Separate anonymous, browser and request-bound clients
src/types/                     Generated database type target
supabase/migrations/           Versioned schema and restricted staff/editorial/administration RPCs
supabase/tests/database/       pgTAP foundation, security, directory, editorial, settings, activity and achievement tests
tests/unit/                    Focused auth, access, themes, public content, publishing and settings tests
docs/                          Setup, database, design, architecture, product and readiness guides
```

Staff and visitor authentication use separate route groups; visitor sign-in is outside the protected visitor area and outside staff MFA. Visitor accounts do not create staff membership. Proxy refresh helps update Supabase sessions but is not an authorization boundary; protected records must be authorized by server data access and database RLS. Editorial reads and previews use private, no-store routes. Draft writes never change public snapshots; administrator publication RPCs validate and replace approved snapshots transactionally. The visitor area currently has no registered-only content.

## Current content and launch decisions

As of 28 November 2026, the linked development site has published association profile, contact and privacy settings, three active club profiles, fifteen achievements, and eight completed events. The Past events list includes the May 2023 Ranchi Press Club championship and the 2025 and 2026 B. K. Birla inter-school championships. The Kanke schedule is listed as Wednesday and Friday, 4:30–6:00 pm, with a reminder to call before visiting. The Press Club listing is published with RDTA's general enquiry email; its current class times require confirmation before visiting. The Gallery includes eleven distinct RDTA Facebook and Instagram archive photos served from the repository; no admin-uploaded Gallery asset or upcoming event date is available yet.

**Latest connection check (26 November 2026):** the linked development project recovered and the local website displays its approved content. All 27 worktree migrations match hosted history. See [the current Supabase connection status](docs/SUPABASE_CONNECTION.md).

The current development project's Auth settings were observed with new sign-ups, anonymous sign-ins and email confirmation enabled. Review whether visitor registration and anonymous access are needed, and verify their RLS/data boundaries before production. Visitor email delivery, recovery, templates and retention periods still need provider-backed verification. No SMS provider is configured.

The temporary administrator has used the AAL2 staff dashboard to review and publish development-site content. Before handover, name the association content owner, primary and backup administrators, recovery contact and technical maintainer. Confirm association ownership of the Supabase organization, email sender, domain, hosting and operator credentials. Use the [administrator transfer steps](docs/AUTH_SETUP.md#transfer-the-existing-rdta-administrator-role) to verify replacement access before deactivating the temporary account.

## Specifications and milestones

- [Product requirements](docs/PRD_Ranchi_District_Taekwondo_Association.md)
- [Technical architecture](docs/TECH_ARCHITECTURE_Ranchi_District_Taekwondo_Association.md)
- [Authentication setup](docs/AUTH_SETUP.md)
- [Database schema and verification](docs/DATABASE.md)
- [Supabase connection verification](docs/SUPABASE_CONNECTION.md)
- [Theme tokens and behavior](docs/THEMING.md)
- [Launch readiness audit](docs/AGENCY_READINESS.md)
- [Performance and cache behavior](docs/PERFORMANCE.md)

The [launch readiness audit](docs/AGENCY_READINESS.md) is the current source for verification status and remaining owner, accessibility, privacy, security, and operations work. Database-backed publishing, visitor email delivery, and real staff invitation/MFA flows still need provider-backed acceptance before launch.
