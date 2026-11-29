# RDTA Website

Ranchi District Taekwondo Association's public website with club, event, notice, achievement and Gallery pages, plus a protected staff area. Public information requires no account. Convex provides application data, staff roles and media storage; Clerk handles staff identity and sessions. Staff privileges are assigned separately from account creation.

## Requirements

- Node.js 22.13 or newer and npm 11.
- A Convex account and a development deployment for local use.

The application uses Next.js 16.4, React 19.3, Clerk Next.js 7 and Convex 1.51. Supabase and Convex Auth are not used by the active website. Supabase source data remains an external rollback archive; Convex holds the copied application data.

## Run locally

```bash
npm ci
npm run convex:dev
```

Sign in to Convex CLI if prompted and select the RDTA development deployment. Convex writes its deployment settings to the ignored `.env.local`. In a second terminal:

```bash
npm run dev
```

Open [the website](http://localhost:3000) or [staff sign in](http://localhost:3000/admin/login). Keep both terminals running.

The selected Clerk development application is `app_3MmEwpOFU2ki2Ipp4JnAWunZLdR`; its Frontend API issuer is `https://resolved-kodiak-9228.clerk.accounts.dev`. The issuer is set on Convex development deployment `acoustic-fly-564`, and Clerk's Convex integration is enabled. The integration adds `aud: "convex"` to the regular session token; no custom JWT template is needed. Local Clerk keys are configured in ignored `.env.local`, and the existing development administrator is linked to Clerk. Never paste the secret key or migration code into chat or commit them.

## Environment

Copy `.env.example` to `.env.local` when setting up a fresh checkout. `npx convex dev` supplies `NEXT_PUBLIC_CONVEX_URL` and Convex deployment settings. Add the Clerk development `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and server-only `CLERK_SECRET_KEY`. Set `SITE_URL` to the canonical site origin and leave `SITE_INDEXING_ENABLED` empty/off until the association approves production indexing.

Convex also needs `CLERK_JWT_ISSUER_DOMAIN` set to the Clerk Frontend API URL. The development deployment already has this value; do not set production until the association selects its Clerk production instance and domain. Keep all secret keys and bootstrap codes out of source control.

## Authentication and staff roles

- Clerk account creation does not grant staff access; new accounts remain unassigned until an administrator reviews them.
- The existing development administrator role is linked to the intended Clerk account. On a fresh deployment, `/admin/setup` links the legacy administrator with the one-time Convex migration code.
- After that, an administrator grants `editor` or `admin` access in `/admin/staff`, or links an existing legacy role to a verified Clerk account.
- Editors can open the dashboard and prepare drafts. Administrators can publish content, manage staff and change site settings.
- Clerk owns sign-in and recovery. Clerk sessions are exchanged for Convex tokens; Convex continues to enforce staff role and active status on every protected operation.

The old Supabase/Convex Auth passwords, passkeys, MFA factors and live sessions were not copied. Every staff member must create a Clerk account; existing Convex staff roles are kept and linked by an administrator. See [Clerk authentication and handover](docs/AUTH_SETUP.md).

## Commands

```bash
npm run dev          # Next.js website
npm run convex:dev   # Convex development deployment and function sync
npm run lint         # ESLint
npm run typecheck    # Generate current Next.js route types, then strict TypeScript check
npm run test:unit    # Focused unit tests
npm run build        # Production build
npm run start        # Serve the last production build
npm run check:routes -- http://localhost:3000
npm run content:audit
npx convex dev --once # Push Convex functions/schema once
```

## Data migration status

The 28 November 2026 snapshot copied 754 Supabase database rows into Convex and 48 Storage objects (4,393,854 bytes). SHA-256 checks matched all 48 file transfers. The app now reads/writes through Convex and stores gallery files in Convex File Storage. Source database records are currently preserved verbatim in indexed Convex migration tables (`sourceRows` and `storageCopies`), rather than fully normalized into table-specific schemas. See [the migration record](docs/CONVEX_MIGRATION.md) for scope and limitations.

The original hosted database remains unchanged outside this repository as a rollback/archive source; the website has no connection to it. No changes have been pushed to GitHub from this worktree. Clerk local keys/integration and development deployment sync still need completion; production deployment, backup/restore, accessibility/security review and association handover remain outstanding.

## Project references

- [Product requirements](docs/PRD_Ranchi_District_Taekwondo_Association.md)
- [Technical architecture](docs/TECH_ARCHITECTURE_Ranchi_District_Taekwondo_Association.md) (original Supabase-era architecture; Convex migration record supersedes its backend details)
- [Convex migration and current backend](docs/CONVEX_MIGRATION.md)
- [Authentication and handover](docs/AUTH_SETUP.md)
- [Launch readiness](docs/AGENCY_READINESS.md)
- [Gallery photo provenance](docs/PHOTO_SOURCE_REVIEW.md)
- [Performance and cache behavior](docs/PERFORMANCE.md)
- [Visual design system](docs/THEMING.md)
