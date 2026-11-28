# RDTA Website

Ranchi District Taekwondo Association's public website with club, event, notice, achievement and Gallery pages, plus protected staff and visitor areas. The active application backend is Convex: database reads/writes, authentication, staff roles and media storage run through Convex. The website uses Convex Auth with usernames and passkeys. Staff privileges are assigned separately from account creation.

## Requirements

- Node.js 22.13 or newer and npm 11.
- A Convex account and a development deployment for local use.

The application dependencies are Next.js 16.4, React 19.3, Convex 1.51 and Convex Auth 2.1. Convex is the only backend integrated with the website. Supabase clients, CLI tools, migrations and the one-time exporter have been removed from this repository after the verified data copy.

## Run locally

```bash
npm ci
npm run convex:dev
```

Sign in to Convex CLI if prompted and select the RDTA development deployment. Convex writes its deployment settings to the ignored `.env.local`. In a second terminal:

```bash
npm run dev
```

Open [the website](http://localhost:3000) or [staff sign in](http://localhost:3000/admin/login). Keep both terminals running. The visitor area is at [http://localhost:3000/member/sign-in](http://localhost:3000/member/sign-in).

For the existing local setup, the one-time first-administrator code is stored in the ignored `.env.local` variable `RDTA_INITIAL_ADMIN_SETUP_CODE`; it is not in Git. The Convex development deployment also needs `INITIAL_ADMIN_SETUP_CODE`, `PASSKEY_RP_ID=localhost` and `PASSKEY_ORIGIN=http://localhost:3000`. Use the code only after signing in with the intended first administrator's passkey. Once the first admin claims access, configure at least one backup administrator, then remove `INITIAL_ADMIN_SETUP_CODE` from the deployment.

## Environment

Copy `.env.example` to `.env.local` when setting up a fresh checkout. `npx convex dev` supplies `NEXT_PUBLIC_CONVEX_URL` and Convex deployment settings. Set `SITE_URL` to the canonical site origin and leave `SITE_INDEXING_ENABLED` empty/off until the association approves production indexing.

Passkey settings belong to the Convex deployment, not the browser bundle. For local development use `PASSKEY_RP_ID=localhost` and `PASSKEY_ORIGIN=http://localhost:3000`. Production requires the association's final HTTPS domain as the RP ID/origin and a separate high-entropy first-admin setup code. Do not put deployment secrets in source control.

## Authentication and staff roles

- First use creates a visitor account and registers a device passkey; it does not grant staff access.
- The one-time setup code can give the first signed-in account the administrator role.
- After that, an administrator grants `editor` or `admin` access in `/admin/staff` after the person creates an account.
- Editors can open the dashboard and prepare drafts. Administrators can publish content, manage staff and change site settings.
- Passkeys are the only sign-in factor implemented in this setup; no separate auth provider is used. Separate TOTP MFA, email invitations and email-based recovery are not implemented. Before launch, name primary and backup admins and have each enroll more than one usable passkey/device.

The legacy `/auth/callback` path is redirect-only and cannot create a Convex session. Previous passwords, TOTP factors and live sessions were not copied. See [Convex authentication and handover](docs/AUTH_SETUP.md).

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

The original hosted database remains unchanged outside this repository as a rollback/archive source; the website has no connection to it. No changes have been pushed to GitHub from this worktree. Production Convex deployment, production-domain passkey configuration, backup/restore, accessibility/security review and association handover still require completion.

## Project references

- [Product requirements](docs/PRD_Ranchi_District_Taekwondo_Association.md)
- [Technical architecture](docs/TECH_ARCHITECTURE_Ranchi_District_Taekwondo_Association.md) (original Supabase-era architecture; Convex migration record supersedes its backend details)
- [Convex migration and current backend](docs/CONVEX_MIGRATION.md)
- [Authentication and handover](docs/AUTH_SETUP.md)
- [Launch readiness](docs/AGENCY_READINESS.md)
- [Gallery photo provenance](docs/PHOTO_SOURCE_REVIEW.md)
- [Performance and cache behavior](docs/PERFORMANCE.md)
- [Visual design system](docs/THEMING.md)
