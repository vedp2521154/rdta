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

The active website backend now uses Convex for public reads, admin reads and writes, role checks, authentication, Gallery upload records, review decisions, and file storage. Public media routes check the publication binding and only serve approved derivatives; original uploads stay private. Gallery image resizing/derivative generation runs in the Next.js server using `sharp` because the Convex cloud deployment did not have the required Sharp platform package. Files and publication decisions are still stored/managed in Convex.

The Convex app deploy includes:

- Public queries for clubs, events, notices, achievements, site profile, Gallery and public image variants.
- Authenticated staff queries and mutations for club/editorial/site-setting/locality workflows, permissions and staff roles.
- Convex Auth username + passkey sign-in for visitors and staff; staff role assignment is separate from account creation.
- Convex Storage upload tickets, private originals, review/approval/withdrawal and protected previews.
- An initial-admin bootstrap guarded by a high-entropy one-time deployment setting and a persistent claim record.

Supabase no longer participates in request handling or authorization. Supabase client packages, CLI, SQL artifacts and the one-time exporter were removed from this repository after the copy was verified. This document preserves the migration record; the original hosted project remains untouched outside the repository as a possible rollback archive.

## Data shape and authentication limits

All copied application records are available in Convex, but most source rows are preserved verbatim in the indexed `sourceRows` landing table. The application has not yet converted every historical row into a table-specific normalized schema. The native Convex `users` table is used for new Convex Auth accounts and staff roles; imported Supabase account/profile records are archival source rows only.

Supabase password hashes, identity provider credentials, live sessions, refresh tokens and TOTP secrets were not exported. They cannot be used to log into Convex. Staff and visitors must register new passkeys; the existing Supabase staff UUID does not automatically map to a Convex Auth user. No separate TOTP MFA, email invitation or email recovery flow exists in the free passkey implementation.

## Development and production status

The existing Convex development deployment is configured with local passkey values (`localhost`, `http://localhost:3000`) and the one-time bootstrap code. Its local copy is in ignored `.env.local` as `RDTA_INITIAL_ADMIN_SETUP_CODE`; never put that value in Git or logs. After the first administrator and a backup administrator confirm access, remove `INITIAL_ADMIN_SETUP_CODE` from that deployment.

This is a development cutover only. Production Convex deployment, production domain/RP ID, passkey enrollment, backup/restore, monitoring and association acceptance have not been verified. Keep the original Supabase project intact until production acceptance and an independent rollback/restore check.

## Migration tooling status

- `convex/schema.ts` defines the imported source-record and storage mapping tables.
- The one-time exporter and temporary Storage-copy endpoint/uploader were removed after the verified transfer. They are not part of the active application or repository.

Do not append an old snapshot to the populated Convex deployment; that will duplicate data. Keep any separately held snapshot files and temporary tokens outside Git. The original Supabase project has not been deleted or modified by this repository cleanup.

## Remaining operational work

1. Choose and configure the association-owned production domain and Convex production deployment; do not reuse development setup secrets.
2. Confirm primary and backup administrators, enroll and test their passkeys on multiple devices, then remove the first-admin code.
3. Verify content parity and admin workflows on the production deployment, including private Gallery originals and public derivative withdrawal.
4. Configure Convex backups/exports, monitoring and an isolated restore drill. Record a rollback plan before switching public traffic.
5. Have RDTA review public privacy wording, content, photos and account-retention choices. Complete independent accessibility/security checks before launch.

Official Convex references: [import/export](https://docs.convex.dev/database/import-export/import), [file storage](https://docs.convex.dev/file-storage/overview), [HTTP actions](https://docs.convex.dev/functions/http-actions).
