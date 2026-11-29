# Supabase to Convex migration record

- **Snapshot copied:** 28 November 2026
- **Convex destination:** development deployment `acoustic-fly-564` in project `rdta-website-dev`
**Supabase source:** unchanged; retained as the rollback/archive source. The website runtime no longer contacts Supabase.

## Copied data

| Source data | Documents | Convex destination |
| --- | ---: | --- |
| Public content: localities, media assets, clubs, events, notices, achievements and site content | 43 | `sourceRows` |
| Editorial records: entities, staff roles, revisions, evidence and audit events | 590 | `sourceRows` |
| Media processing records | 48 | `sourceRows` (`media_objects`) |
| Gallery upload and publication records | 24 | `sourceRows` |
| Supabase Auth profile fields (no credentials) | 1 | `sourceRows` (`auth_profiles`) |
| Supabase Storage object metadata | 48 | `sourceRows` (`storage_objects`) |
| Supabase Storage file bytes | 48 / 4,393,854 bytes | Convex File Storage, mapped by `storageCopies` |
| **Total database documents** | **754** | **754 imported source records** |

All 48 transferred files were compared with SHA-256 at both ends; all matched, and Convex file sizes matched the source. There were no missing source paths or duplicate `(sourceTable, sourceId)` keys.

## Current application backend

The active website backend uses Convex for public reads, admin reads and writes, staff roles, Gallery upload records, review decisions, and file storage. Clerk now handles staff identity and sessions; Convex verifies Clerk JWTs and enforces roles/capabilities. Public media routes check the publication binding and only serve approved derivatives; original uploads stay private. Gallery image resizing/derivative generation runs in the Next.js server using `sharp` because the Convex cloud deployment did not have the required Sharp platform package. Files and publication decisions are still stored/managed in Convex.

The Convex app deploy includes:

- Public queries for clubs, events, notices, achievements, site profile, Gallery and public image variants.
- Authenticated staff queries and mutations for club/editorial/site-setting/locality workflows, permissions and staff roles.
- Clerk sign-in for staff candidates; public visitors use the site without accounts, and staff role assignment is separate from account creation.
- Convex Storage upload tickets, private originals, review/approval/withdrawal and protected previews.
- An initial-admin bootstrap guarded by a high-entropy one-time deployment setting and a persistent claim record.

Supabase no longer participates in request handling or authorization. Supabase client packages, CLI, SQL artifacts and the one-time exporter were removed from this repository after the copy was verified. This document preserves the migration record; the original hosted project remains untouched outside the repository as a possible rollback archive.

## Authentication provider cutover

On 29 November 2026, this worktree was changed from Convex Auth passkeys to Clerk for staff sign-in. Existing Convex staff records, roles and audit history stay in place; the `users` table now stores the Clerk subject ID used to map verified identities to those roles. A one-time code is configured only on the development Convex deployment to link its existing active administrator. New Clerk accounts start unassigned and cannot receive access until an administrator approves them. Existing editors/staff must be linked by an admin after identity verification.

The selected development Clerk Frontend API issuer is `https://resolved-kodiak-9228.clerk.accounts.dev`; it is set as `CLERK_JWT_ISSUER_DOMAIN` on `acoustic-fly-564`. The Clerk Convex integration is enabled and adds the `aud: "convex"` claim to regular session tokens. Local development API keys still need to be added before sign-in can be used. Production authentication has not been changed.

## Data shape and authentication limits

All copied application records are available in Convex, but most source rows are preserved verbatim in the indexed `sourceRows` landing table. The application has not yet converted every historical row into a table-specific normalized schema. The native Convex `users` table stores staff roles and the Clerk subject ID; imported Supabase account/profile records are archival source rows only.

Supabase password hashes, identity provider credentials, live sessions, refresh tokens and TOTP secrets were not exported. Convex Auth passkeys and sessions are also not portable to Clerk. Staff must create Clerk accounts; the existing Convex role records are preserved and linked to Clerk subjects through the guarded administrator flow. Clerk's current docs allow MFA in development but require a paid plan for production; because a free production option was requested, settle the provider/plan before enabling production staff access.

## Development and production status

The existing Convex development deployment `acoustic-fly-564` has `CLERK_JWT_ISSUER_DOMAIN` and the one-time `CLERK_ADMIN_MIGRATION_CODE`; its local counterpart remains in ignored `.env.local`. Never put either secret in Git, chat or logs. The admin link has completed and the persistent claim record blocks reuse. The old `INITIAL_ADMIN_SETUP_CODE` remains a separate bootstrap setting for empty deployments.

This is a development cutover only. The Clerk functions/schema are synced, integration is enabled, local Clerk keys are configured, and both sign-in and the active administrator role were verified. Production deployment, backup administrator, role mapping, backup/restore, monitoring and association acceptance remain outstanding. Keep the original Supabase project intact until production acceptance and an independent rollback/restore check.

## Migration tooling status

- `convex/schema.ts` defines the imported source-record and storage mapping tables.
- The one-time exporter and temporary Storage-copy endpoint/uploader were removed after the verified transfer. They are not part of the active application or repository.

Do not append an old snapshot to the populated Convex deployment; that will duplicate data. Keep any separately held snapshot files and temporary tokens outside Git. The original Supabase project has not been deleted or modified by this repository cleanup.

## Remaining operational work

1. Add a backup admin and map each remaining legacy staff role. Verify sign-in, sign-out, inactive staff and editor/admin capabilities.
3. Choose and configure the association-owned production domain, Clerk production instance and Convex production deployment; do not reuse development setup secrets.
4. Verify content parity and admin workflows on the production deployment, including private Gallery originals and public derivative withdrawal.
5. Configure Convex backups/exports, monitoring and an isolated restore drill. Record a rollback plan before switching public traffic.
6. Have RDTA review public privacy wording, content, photos and account-retention choices. Complete independent accessibility/security checks before launch.

Official Convex references: [import/export](https://docs.convex.dev/database/import-export/import), [file storage](https://docs.convex.dev/file-storage/overview), [HTTP actions](https://docs.convex.dev/functions/http-actions).
