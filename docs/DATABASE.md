# Database foundation

This database foundation has grown to cover public clubs, events, notices and achievements; private editorial revisions and evidence; staff authorization and invitations; and approved site settings. Migrations and local fixtures are versioned in `supabase/`. The latest runtime evidence and remaining blockers are recorded in [AGENCY_READINESS.md](AGENCY_READINESS.md); older milestone notes below describe the original implementation plan.

## Current linked development project — 8 November 2026

The linked development project matches all 27 SQL migration versions in the handover worktree, including the four gallery migrations applied on 26 November. After applying them, the read-only `npm run db:check` passed public reads and anonymous-denial checks. One association settings snapshot, three clubs, fifteen achievements and eight completed events have been published through the site. The end-to-end hosted AAL1/AAL2 staff and Storage test matrix remains pending.

The Supabase security advisor currently reports 50 authenticated-callable `SECURITY DEFINER` functions. Database definitions inspected for this audit call `private.require_admin()` or `private.require_editor()` (which require active roles and AAL2), or explicitly check AAL2/admin; `get_my_staff_access()` returns only the caller's own row. The linter warning remains a reminder to keep direct-RPC role-denial tests current. The advisor also reports leaked-password protection disabled; enable it before production. See [AGENCY_READINESS.md](AGENCY_READINESS.md).

## Local prerequisites

- Node.js 22.13.0 or newer and npm 11 (the project lockfile was produced with Node.js 24.21.0 and npm 11.19.0).
- Supabase CLI 2.120.0, installed as an exact project development dependency.
- A running Docker-compatible container runtime on Windows, such as Docker Desktop. Supabase's documented `start` and `test db` workflow requires Docker-compatible services. The website itself does not need the local database or Supabase credentials.

Install dependencies, then start the local-only Supabase project:

```bash
npm ci
npm run db:start
```

The CLI applies migrations on startup. To rebuild the disposable local database and load deterministic synthetic fixtures:

```bash
npm run db:reset
```

This script intentionally omits `--linked`; do not add it. The local fixture file `supabase/seed.sql` is configured only in this local project. Do not use its contents as production data.

Run database security and integrity tests against the local database:

```bash
npm run db:test
```

Regenerate database types after applying reviewed migrations:

```bash
npm run db:types
```

Types are introspected from the running local database into `src/types/database.types.ts`; do not hand-edit this generated file. Stop local services when finished with `npm run db:stop`.

For code-only work, the app remains runnable without Supabase:

```bash
npm run dev
```

## Schema boundary and tables

Only `public` and Supabase's `graphql_public` schema appear in `supabase/config.toml`'s Data API schema allowlist. `private` is not exposed. Grants are also revoked explicitly, so schema omission is not the only protection.

| Schema/table | Purpose |
|---|---|
| `public.localities` | Enabled locality labels for directory filters |
| `public.clubs` | Approved club details and verified public contacts |
| `public.events` | Approved event details, date mode, status and registration instructions |
| `public.notices` | Approved HTML/text notice and separate response deadline/visibility expiry |
| `public.achievements` | Approved result fields with exact-date or year-only precision |
| `public.media_assets` | Approved public metadata and available derivative labels; no original paths |
| `public.site_content` | One bounded approved site-content JSON object |
| `private.staff_accounts` | Auth user reference, editorial role and active/provisioning state; no fixture accounts |
| `private.content_entities` | Typed registry and current public version for snapshot identities |
| `private.content_revisions` | Bounded, kind-specific draft/submission payloads and version metadata |
| `private.content_evidence` | Private factual source and media permission evidence references |
| `private.media_objects` | Private object paths, hashes, sizes and processing state |
| `private.audit_events` | Private editorial action metadata |

Public snapshots reference the private entity registry by UUID and database triggers verify the content kind. Revisions point at that registry; evidence may point at a revision and must match its entity. Foreign keys use restrictive deletion so public history, evidence, or audit records are not silently cascaded away.

Revision payloads have a required `kind` and `schema_version`, a 32 KiB maximum, and an allowlist of top-level fields. Milestones 6 and 8 add strict bounded club, event, and notice payload validators in both the application and database publication path. Club, event, and notice public snapshots can be changed only through their reviewed publication RPCs.

## State and integrity rules

- Snapshot `publication_state` is `published` or `unpublished`, defaults to unpublished, and remains separate from `is_archived`.
- Club operational state is `active` or `inactive`. A published active club must have at least one phone, WhatsApp number, or public email.
- Event operational state is `scheduled`, `postponed`, `cancelled`, or `completed`, separate from publication. Published postponed/cancelled records remain readable.
- Event timed and all-day fields are mutually exclusive. Timed instants use `timestamptz`; all-day ranges use inclusive `date` values. Business interpretation is fixed to `Asia/Kolkata`. A deadline cannot be after the effective start.
- Notice response deadlines and visibility expiry are distinct timestamps.
- Event registration eligibility is computed against the database clock. Timed start/end/deadline instants are UTC-backed `timestamptz` values displayed in Asia/Kolkata; all-day end dates are inclusive and expire at the following India-local midnight. Notice expiry moves a published notice into Archive without making its detail URL private.
- Achievement dates are either one exact `date` or a year only; the schema does not invent a month or day.
- Slugs have a bounded lower-case form and case-normalized unique indexes. Club publication validates bounded weekday arrays, time ranges, allowed schedule keys and note length. Site content has a bounded JSON key allowlist. Media paths are unique and kept only in `private`.
- Public snapshot/entity `updated_at` values are maintained by database triggers; revision timestamps are updated by the revision RPCs. No checks depend on the current time.
- Only one `draft` or `submitted` revision can be open per entity. Revision numbers are unique per entity and retain a base public version for future conflict handling.

## Access policy and staff RPC contracts

RLS is enabled on all exposed public tables. Anonymous and authenticated roles receive explicit `SELECT` grants only. Localities have an explicit enabled-row policy; other public tables return only published snapshots. Archive filtering remains an application listing decision. `anon`, `authenticated`, and `service_role` have no direct private schema/table/sequence access and no public snapshot mutation grants.

The M3 migration adds three deliberately narrow `public` RPC wrappers, because `private` remains absent from the Data API schema allowlist:

| RPC | Caller and result |
|---|---|
| `get_my_staff_access()` | Signed-in caller receives only their own provisioning/role/active state; no staff row yields no result. It supports the minimum AAL1 onboarding check. |
| `admin_list_staff_access()` | Active admin with JWT AAL2 receives the fields needed to manage provisioned staff: Auth UUID, approved display name, role, active state and provisioning/revocation timestamps. |
| `admin_change_staff_access(uuid,text,boolean)` | Active admin with AAL2 may change another already-provisioned account's role/activity. It cannot create or invite an Auth user. |

Each wrapper verifies `auth.uid()`, current active membership, role and (for admin functions) AAL2 inside a `SECURITY DEFINER` function with an empty search path and fully qualified references. The database exposes no direct private table access to client roles. The wrappers are owned by a dedicated `NOLOGIN` `rdta_staff_rpc_owner` role with narrow SELECT/UPDATE/INSERT privileges for the staff and audit tables. Execution is revoked broadly and granted only to `authenticated`; the admin wrappers deny self-change and serialize last-active-admin checks with a transaction advisory lock. Staff changes append bounded actor/target role/activity metadata to `private.audit_events`; no passwords, tokens, factors, or email addresses enter the audit payload.

`supabase/tests/database/staff_authorization_test.sql` verifies wrapper grants, unauthorized call rejection, the non-login function owner, private schema isolation and the serialized-lock contract. All 41 assertions passed against the linked development database and an isolated PostgreSQL run on 27 November. A multi-session test of concurrent last-admin changes remains open.

Milestone 5 adds `public.search_public_clubs(text,text,integer,integer)` in `20261013000100_public_club_directory.sql`. It is `STABLE`, `SECURITY INVOKER`, fixes `search_path`, and runs under the anonymous or ordinary authenticated caller's existing table grants and RLS. It accepts bounded search text, locality slug, page and a page size capped at 24; escapes SQL LIKE wildcard characters and matches case-insensitively against club name/locality. It filters to published, active, unarchived clubs and enabled localities, orders locality/name/ID, applies pagination in PostgreSQL and returns only the card projection and count metadata. Execution is granted to `anon` and `authenticated`, never to `PUBLIC` or `service_role`. Club details use separate explicit table projections and filter unpublished/archived rows before rendering.

`supabase/tests/database/club_directory_test.sql` verifies caller privileges, wildcard/filter behavior, combined filters, enabled locality, active/published/archive selection, the private-field boundary, stable 24-row pagination and the page-two result. It is prepared but has not run because Docker/Podman is unavailable. Generated `src/types/database.types.ts` also cannot be refreshed until the migration is applied to a local database.

Milestone 6 adds `20261014000100_editorial_workflow.sql`. Its scoped session RPCs are `editor_list_club_revisions`, `editor_read_club_revision`, `editor_create_club_draft`, `editor_save_club_draft`, `editor_submit_club_revision`, `editor_reopen_club_revision`, `admin_read_club_review`, `admin_record_club_verification`, `admin_reject_club_revision`, `admin_publish_club_revision`, and `admin_set_club_visibility`. Each operation checks the JWT identity, current active staff membership, role, and AAL2 in the database. Private tables remain inaccessible directly. The editor response contains only a revision's approval state; evidence summaries/references are returned by the administrator-only review operation.

The `rdta_editorial_rpc_owner` role is `NOLOGIN` and has narrowly granted table privileges plus `BYPASSRLS` to perform the reviewed public snapshot write through explicit SQL. No browser or server action uses this role directly. `admin_publish_club_revision` locks the revision/entity, checks expected revision and public versions, validates the enabled locality, contact/date/state/schedule requirements and a verification record whose stored payload fingerprint matches this exact submitted revision. Snapshot upsert, public-version increment, registry update, Published state, and audit entry run in the same PostgreSQL transaction. A database exception rolls them all back. A trigger freezes submitted payloads until reopen and prevents any later change to a published revision. Unpublish and archive are separate administrator RPC calls; both bump the registry/public version to stale outstanding revisions.

`supabase/tests/database/editorial_workflow_test.sql` covers RPC grants, AAL2 and role checks, direct snapshot-write denial, live and draft separation, stale saves, frozen submissions, approval, version and audit changes, rejection, reopening, unpublishing, archiving and stale-base publishing. Its 64 assertions passed in an isolated PostgreSQL run on 27 November.

The web client and ordinary editorial operations use the caller's session. The isolated media client uses `SUPABASE_SECRET_KEY` to process uploaded photos, stream authorized private previews and serve currently published derivatives. The linked development schema has the gallery migrations. Its current app runtime still needs a dedicated media key.

Milestone 8 adds `20261016000100_events_notices.sql`. Anonymous `search_public_events` and `search_public_notices` RPCs return bounded pages of approved public snapshot fields with a database `asOf` timestamp; direct detail reads separately select published rows. `public_activity_now()` gives the server an authoritative boundary clock for detail reads. Private editor RPCs create, save, list, read, submit and reopen revisions. Administrator-only operations bind source verification to the submitted payload hash, reject with a reason, publish an immutable revision transactionally, and update visibility with optimistic public-version checks. Snapshot triggers reject material writes that do not match a complete submitted revision. Event publication requires title, stable slug, summary/body, type, event date rules, venue, operational state and approved public contact. Notice publication requires title, stable slug, category/body and issue date; expiry and response deadline stay independent. `official_links` is a bounded array validated as public HTTPS links.

Event search derives upcoming/ongoing/past from the database clock and Asia/Kolkata date boundary; cancelled and postponed remain distinct operational groups. Registration CTA eligibility is strict before start and deadline equality closes registration. The UI refreshes open pages at known start/end/deadline/expiry boundaries, using only the server-supplied timestamp for eligibility. Current notice search excludes explicitly archived and expired rows; Archive keeps their published details readable. Homepage highlights and sitemap entries use approved public snapshots. The local seed still contains only synthetic event/notice rows. Separately, the linked development database now has reviewed live association settings, club profiles and achievement records; those were published through the admin workflow and are not seed data.

`supabase/tests/database/events_notices_test.sql` covers anonymous, editor and admin permissions, frozen submissions, live-snapshot separation, revision-bound publication, public event search, private ID exclusion and notice archival. Its 71 assertions passed in an isolated PostgreSQL run on 27 November.

## Local fixture data

`supabase/seed.sql` includes only labelled synthetic records and reserved `.invalid` email destinations. It exercises published/unpublished snapshots, active/inactive clubs, all four event states and both date modes, separate notice dates, revisions, media metadata/objects, and private evidence. The directory test adds temporary synthetic records inside a rolled-back transaction to check pagination. There are no real staff accounts, passwords, association contacts, or claimed accomplishments.

## Related milestones

- Milestone 3 adds staff authentication, MFA, role checks and protected routes; its SQL extension is `20261012000200_staff_authorization.sql`.
- Milestone 5 adds the anonymous directory RPC and database test; its SQL extension is `20261013000100_public_club_directory.sql`.
- Milestone 6 adds controlled transactional editorial publishing, revision conflict handling and audit operations.
- Milestone 7 adds paginated club administration, revision-bound factual/contact/location review, locality management, and an approved site-content revision workflow. Its migration adds `20261015000100_club_site_administration.sql`; its protected operations are listed there and in `supabase/tests/database/site_administration_test.sql`.
- Milestone 8 adds public event and notice directories/details, time-derived grouping/registration/expiry behavior, protected editors and administrator publication. Its migration and database test are `20261016000100_events_notices.sql` and `supabase/tests/database/events_notices_test.sql`.
- Active staff at AAL2 can use `/admin/media` to reserve a path for 30 minutes, upload their own JPEG, PNG or WebP up to 6 MiB through the authenticated Storage API, and see its status. Storage rules block direct reads, updates, deletes and signed uploads by staff. Processing checks file bytes and dimensions, rejects animation, and creates three private WebP variants with metadata removed. The uploader and active admins with AAL2 can preview ready photos.
- At `/admin/media/review`, an active AAL2 admin can review public metadata, record permission privately and publish the exact processing attempt and variant hashes in one transaction. Withdrawal disables public access, keeps an audit trail and records counts of dependent content for follow-up. Synthetic image checks and isolated PostgreSQL checks with simulated Storage passed. Hosted Storage and full browser workflow verification remain pending.
- Hosted staging/production projects, credentials, backups and deployment are intentionally not configured here.

## Historical verification state

On 1 November 2026, the development database migration history matched all 16 local migration versions, public/private access probes passed, and all seven linked pgTAP suites passed in rollback-only transactions. These results predate the 8 November migrations. They do not verify production configuration, non-staff/AAL1/editor/admin denial against the current schema, simultaneous transaction behavior, or backup restoration. Use a fresh disposable local database for replay and concurrency testing; never reset a linked database.

On 27 November 2026, the linked development project matched all 27 migration versions. The staff authorization suite passed 41 assertions against the current linked development database using simulated request claims and transaction-local fixtures. A follow-up query confirmed zero persisted staff fixtures and one active administrator. The suite covers database role checks. Provider sign-in, MFA enrollment, invitation and recovery email still need release-environment verification.

On 27 November 2026, all 27 migrations and the then-current synthetic seed replayed on a disposable PGlite PostgreSQL instance. All seven existing pgTAP suites passed, with 304 assertions across the foundation, staff, clubs, editorial workflow, events and notices, achievements, and site administration. The local replay supplied simulated Auth and Storage schemas. The seed's site-settings draft was later changed to synthetic contact values; its JSON was parsed but the full replay has not been repeated. The replay covers application SQL and leaves hosted provider, concurrency and recovery behavior to the release checks.

For a populated development project, run `npm run db:test:linked -- staff_authorization_test.sql` to exercise the staff suite with its own fixtures. The shared seed includes a singleton site settings record, so use a disposable empty database for suites that load that seed.

Recent additions include achievements and evidence review (`20261023000100` through `20261023000400`) and protected staff invitations (`20261024000100`). Their database assertions are in `supabase/tests/database/achievements_test.sql` and the updated staff authorization suite.
