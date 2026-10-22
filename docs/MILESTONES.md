# Delivery Milestones

This 12-step breakdown follows the PRD and technical architecture. The Milestone 6 brief moves the shared editorial workflow forward from the earlier tracker; events, achievements, and media remain later content milestones. Milestone 1 is marked complete only after its application checks pass.

| # | Milestone | Scope | Status |
|---:|---|---|---|
| 1 | Project foundation | Next.js/TypeScript/Tailwind/ESLint setup, shared design tokens, environment template, documentation, minimal development page | **Complete** |
| 2 | Database and schema foundation | Supabase project/environment setup, migrations, public/private schema boundaries, grants, RLS, baseline security tests | **Hosted connection, 11 migrations and 248 rollback-only DB assertions verified; fresh full-stack/concurrency acceptance pending** |
| 3 | Staff authentication, access, and themes | Invitation-based staff provisioning, MFA, role checks, protected dashboard boundary, recovery, and shared Light/Dark/System appearance | **Implementation in place; acceptance verification pending** |
| 4 | Public site shell and approved identity | Shared navigation/footer, Home/About/Contact/Privacy, public module landing states, approved snapshot reads, SEO/accessibility and responsive layouts | **Implementation in place; 200% zoom/System live-switch checks pending** |
| 5 | Club discovery | Verified locality data, searchable/filterable directory, pagination and club detail/contact journeys | **Directory DB fixtures verified; populated approved browser journey pending** |
| 6 | Private revisions, review, and publishing | Club draft/save/preview/submit/reopen/reject/publish, transactional snapshots, approval evidence, visibility operations, conflict handling and audit | **Implementation in place; database and browser acceptance pending** |
| 7 | Club and site settings administration | Verified club records and approved association profile/settings management | **Implementation in place; database and authenticated browser acceptance pending** |
| 8 | Events and notices | Date/status model, event detail and registration instructions, notice deadlines and archive behavior | **Implementation complete; acceptance blocked by real staff/MFA and populated browser journeys** |
| 9 | Achievements and results | Verified results, date precision, private evidence and approved public fields | Planned |
| 10 | Gallery and media lifecycle | Private uploads, trusted processing, approval, checked delivery, accessibility and withdrawal | Planned |
| 11 | Quality, privacy, and security | Accessibility, responsive behavior, SEO, performance, privacy, security and end-to-end acceptance checks | Planned |
| 12 | Deployment, recovery, and handover | Production environments, compatible migrations, monitoring, backups, restore exercise, content sign-off and ownership runbooks | Planned |

## Phase mapping from the PRD

- PRD M0 — Confirm identity/content: prerequisite decisions across Milestones 2–12.
- PRD M1 — Secure foundation: Milestones 2–3.
- PRD M2 — Public discovery: Milestones 4–5.
- PRD M3 — Editorial/activity: Milestones 6–10.
- PRD M4 — Launch/handover: Milestones 11–12.
- PRD M5 — Evidence-led enhancements: separate future scope decision after launch; it is not included in the 12 Milestone 1–launch steps above.

## Milestone 1 acceptance record

Complete the row above only when each check is recorded:

- [x] `npm run lint` passes.
- [x] `npm run typecheck` passes.
- [x] `npm run build` passes.
- [x] `npm run dev` starts and `/` returns HTTP 200 with the development page.
- [x] The page is checked at 360px and 1280px viewport widths; neither size has horizontal document overflow.

## Milestone 2 acceptance record

The migration, local-only synthetic seed, and pgTAP role/integrity suite are prepared. Do not mark this milestone complete until these commands pass against a fresh local database and generated types have been written from that database:

- [ ] `npm run db:start` starts the local Supabase stack and applies the migration.
- [ ] `npm run db:reset` successfully rebuilds the disposable local database and loads fixtures.
- [ ] `npm run db:test` passes all pgTAP checks using actual database roles and RLS.
- [ ] `npm run db:types` generates `src/types/database.types.ts` from the local schema.
- [x] `npm run lint`, `npm run typecheck`, and `npm run build` pass (Node.js 24.21.0, npm 11.19.0).

The current machine has no Docker-compatible runtime, so the database checks and type generation remain pending. Application checks will be recorded after this implementation is complete.

## Milestone 3 acceptance record

The implementation includes request-bound Supabase SSR clients and refresh proxy, verified server identity checks, TOTP enrollment/challenge, invitation/recovery callbacks, role-derived capabilities, restricted database access functions, and a minimal protected dashboard/staff access screen. Theme preference is rendered from a same-site cookie before hydration and uses OS media preferences for System mode.

Do not mark this milestone complete until all applicable checks pass against an available local Supabase runtime/provider project and browser:

- [ ] Fresh local migrations apply, including restricted staff authorization functions.
- [ ] Database tests exercise anonymous, non-staff, inactive, AAL1, AAL2, editor/admin, direct RPC elevation, last-admin and concurrent last-admin cases.
- [ ] Invitation acceptance, password setup/reset, TOTP enrollment/challenge, sign-out and revoked access are exercised with local auth.
- [x] `npm run test:unit`, `npm run lint`, `npm run typecheck`, and `npm run build` pass.
- [ ] Browser checks verify no auth redirect loop, no protected cache headers, no hydration error, theme persistence/System OS changes and keyboard use.
- [ ] Layouts are checked at 360px and 1280px in Light and Dark modes.
- [ ] Provider callback allowlists, production email delivery, first-admin/recovery ownership and a real lost-device reset procedure are confirmed.

Local verification record: unit tests (4/4), ESLint, Next route type generation/strict typecheck, production build and a development HTTP smoke check pass. `/` returned 200 and rendered “Website under development.”; anonymous `/admin` redirected once to `/admin/login` with a no-store response; login, recovery and MFA routes rendered without credentials; a malicious callback destination was reduced to the configured local login route. Browser checks at 360px and 1280px confirmed the public/staff route shells render; Light/Dark/System selection and explicit theme persistence after reload worked in the browser.

The full Milestone 3 acceptance remains pending: local database execution is blocked because Docker/Podman is unavailable; provider-backed invitations, MFA enrollment/challenge, real factor revocation, and concurrent last-admin runtime tests could not be exercised. System-mode live OS switching, browser hydration diagnostics and all route/theme viewport combinations also need the full browser/security pass. Hosted invitation delivery and provider administration are not configured. These provider/database gaps are not treated as passed checks.

## Milestone 4 acceptance record

The public site now uses one shared header/navigation and footer for all public routes. The public query boundary uses the anonymous client, reads explicitly selected fields from published snapshots, excludes archived and inactive club records, and maps data to minimal public summaries. It does not query private editorial tables, use the staff session, or use the secret key. Local test fixtures are labelled “Local sample” when displayed. The public presentation uses the shared theme tokens and platform font stack; no association logo, photograph, contact destination, affiliation, achievement claim or testimonial has been invented.

- [x] Home, About, Contact and Privacy routes render; all requested public navigation destinations resolve.
- [x] Club, event, notice, achievement and gallery routes have headings, introductions and useful states without fake search/filter controls or invented detail routes.
- [x] Published-listing query errors/configuration absence are distinguished from a successful empty collection; focused unit tests cover both outcomes.
- [x] Public layouts reflowed without horizontal overflow at 320px, 360px, 390px, 430px, 768px and 1280px; Home also checked at 1440px. The Find a Club action stays in the initial 360 × 800 viewport.
- [x] Mobile menu opens, closes with Escape, restores focus to its trigger, closes after navigation, and exposes Events/Notices to pointer and keyboard users. Active navigation is marked with `aria-current`.
- [x] Light and Dark presentations were inspected; the selected theme persisted through public navigation and reload. System mode rendered the current OS preference through CSS media queries.
- [x] Public routes use page titles/descriptions, configured-origin canonicals where available and `noindex` metadata while identity/content remain unapproved.
- [x] Existing staff login remains reachable; a signed-out `/admin` request redirects to `/admin/login`.
- [x] `npm run test:unit` passes 6 tests; `npm run lint`, `npm run typecheck`, and `npm run build` pass.
- [ ] Verify 200% browser zoom and changing the OS appearance while System is selected. The available in-app browser exposed viewport sizing but did not expose browser zoom or OS-preference emulation controls; those checks are not claimed as passed.

No approved association profile, public contact destination, club listing, event, notice, achievement, photo, privacy policy or correction contact was supplied. The Privacy page is explicitly a preliminary factual summary pending association review. These content and ownership decisions still block production launch. Local browser checks use no Supabase credentials, so the service-unavailable presentation was exercised; genuine empty-result behavior is covered by the focused collection-state test rather than a live database request. The database/auth-backed variants and public fixture result rendering still need a local Supabase runtime, which is unavailable without Docker/Podman.

## Milestone 5 acceptance record

Milestone 5 implements `/clubs` and `/clubs/[slug]` over anonymous, server-only public Supabase queries. The directory filters and paginates approved active snapshots through a caller-privilege `search_public_clubs` database function. Cards and detail pages receive explicit public fields only. The directory form uses GET URL state (`q`, `locality`, `page`) and the homepage preview links to the same detail route. Detail pages retain published inactive records with an inactive message, suppress club enrollment/contact actions for those records, use only validated club/association contact destinations, and compute the verification age from the Asia/Kolkata date. Missing and archived records use the Next.js 404 path; query failures render a retry state.

- [x] Directory GET filters trim/bound search text, normalize malformed page/filter parameters, combine search/locality and preserve URL state through pagination.
- [x] A narrow security-invoker RPC applies literal case-insensitive name/locality search, enabled-locality filtering, active/published/unarchived filtering, stable locality/name/ID ordering and bounded database pagination. It returns only card fields.
- [x] Public locality and detail reads use the anonymous client and explicit projections; no staff cookies, private evidence or secret client are used.
- [x] Cards and detail pages distinguish empty and unavailable states, omit absent fields/actions, show the exact schedule fallback, and retain labelled local synthetic records only when returned from local fixtures.
- [x] Inactive records show “Training currently inactive.” and do not show club contact, directions or joining instructions. Association fallback uses only the approved `site_content.public_contact` value or the existing Contact route.
- [x] Contact validation covers E.164, email, an approved HTTPS directions host set, safe WhatsApp encoding and unsafe destination rejection.
- [x] India-date freshness tests cover exactly 90 days and 91 days, including UTC/India date rollover.
- [x] Home → Find a Club links to the directory, and the active club preview uses the same ordered public query and links to details.
- [x] Unit tests (11), lint, typecheck, and production build pass. Directory and homepage layouts were checked at 360px and 1280px in both Light and Dark; none overflow horizontally. The unavailable state is visible with no Supabase configuration.
- [ ] Apply migration `20261013000100_public_club_directory.sql`, run `npm run db:reset` and `npm run db:test` on a fresh local Supabase database, and regenerate `src/types/database.types.ts` with `npm run db:types`. The database suite now contains 22 directory assertions. Docker and Podman are not installed on this machine, so database-backed RLS, RPC wildcard/pagination and detail 404 behavior remain unverified.
- [ ] Recheck Home → directory → published active/inactive detail using local synthetic records in both themes and desktop/mobile viewports. Without the local database there are no club cards/details to traverse in the browser.
- [ ] Obtain and approve real association club/locality/contact facts before production launch; none were supplied and no production fallback data was added.

Milestone 5 is not marked complete until the pending database and record-backed checks above pass. No hosted Supabase project is configured.

## Milestone 6 acceptance record

Milestone 6 adds `20261014000100_editorial_workflow.sql`, private club revision DAL/actions, protected editor and administrator screens, a private preview through the public club renderer, and administrator-only unpublish/archive controls. A revision version and public base version are checked in database operations. Publishing locks the submitted revision and entity, validates its typed payload and revision-bound private verification, writes the explicit `public.clubs` snapshot, advances the public version, records decision metadata, and marks the revision published in one transaction. The dedicated non-login RPC owner is the only application path that may write a public club snapshot. Published revisions are immutable; submitted revisions are frozen until reopened. Editors can see only whether current-revision verification is approved; evidence summaries and private references are returned only to administrator review.

- [x] Club draft validation bounds content, contact formats, schedules and external directions URLs; strict submission requires name, enabled locality, approved address, current factual date, operational state, contact and private fact owner.
- [x] Verification approval is recorded by an administrator against the current submitted payload. Publication rechecks the exact payload fingerprint so a changed revision cannot reuse its approval.
- [x] Migrations/RPCs cover create, save, list/read, submit, reopen, admin evidence review/approval, reject, publish, unpublish and archive. Every operation rechecks role/AAL2 in the database; publication also checks revision and public versions.
- [x] Application unit tests (13 total), ESLint and strict TypeScript checks pass.
- [ ] `npm run db:reset` and `npm run db:test` pass on a fresh local database, including `editorial_workflow_test.sql`; generated database types are refreshed afterward. Docker/Podman and `psql` are unavailable in this environment, so SQL syntax, role/RLS behavior, publish rollback and concurrent conflict behavior are not runtime-verified.
- [ ] Run editor → preview → submit → admin verification/review → publish → public visitor browser journey, plus rejection/reopen and both visibility operations, at mobile and desktop widths in Light/Dark/System themes. No Supabase credentials or authenticated test accounts are configured, so only the public no-credential UI can be opened here.
- [ ] Check public cache refresh and the displayed “Published; refresh pending.” recovery state with a real application cache/runtime. Current public club reads are dynamic; no shared public content cache is enabled.

**Milestone 6 is not complete.** The code and test suite are prepared, but its required database authorization/transaction checks and browser workflow have not passed. Do not mark this row complete until those checks pass.

## Milestone 7 acceptance record

Milestone 7 adds administrator/editor club management at `/admin/clubs`, the administrator-only `/admin/localities` and `/admin/settings` screens, dashboard counts and navigation, and database operations in `20261015000100_club_site_administration.sql`. Club editing reuses Milestone 6 revisions and publication RPCs. Editors can create incomplete drafts, save, preview, and submit, but cannot supply private owner identity or approve/publish. Administrators record the responsible fact owner, factual source/reference, contact and location permissions, and private notes against the submitted revision. The publication trigger requires current-payload evidence, and the most recent permission decision is authoritative. Duplicate public/open club slugs are rejected at submission. Published slugs remain stable; archive removes records from ordinary listings while retaining approved historical detail pages.

Localities are added/renamed/enabled through an administrator RPC with normalized unique labels/slugs, optimistic timestamps and audit records. Referenced localities cannot be disabled; their public locality slug is retained during label changes. Site settings use a private `site_content` revision and only update the approved singleton when an administrator explicitly publishes; actual publication actor, revision and audit history are stored. Supported settings are bounded public content, validated contacts, safe HTTPS links, and approved brand-asset references; secrets and deployment configuration are excluded. Publishing invalidates the public pages, header/footer and sitemap affected by the change. Administrator/private routes remain dynamic and no-store.

- [x] Application screens, role-gated actions, private/public separation, revision-bound evidence, optimistic conflict checks, reviewed status actions, and non-deletion archive behavior are implemented.
- [x] Unit tests cover site-settings schemas, publication requirements, URL safety and role capabilities; all 17 unit tests pass. ESLint, strict typecheck and production build pass.
- [x] Local public homepage responded with HTTP 200 and rendered in the in-app browser using the current no-credential configuration.
- [ ] Apply all migrations to a fresh local Supabase database and pass `npm run db:reset` and `npm run db:test`, including `site_administration_test.sql` and the updated `editorial_workflow_test.sql`; refresh generated database types with `npm run db:types`. `npm run db:test` was attempted and failed to connect to `127.0.0.1:54322` because the local Supabase/Postgres service is not running and Docker/Podman is unavailable. SQL compilation, role/RLS behavior, trigger enforcement, audit rollback and concurrency therefore remain unverified.
- [ ] Exercise editor draft → preview → submit → administrator evidence review → publish → public directory/detail, rejection/reopen, active/inactive, publish/unpublish/archive/unarchive, locality changes and site-settings publication against synthetic records in a configured local Supabase instance. No Supabase credentials or authenticated test accounts are configured, so those protected journeys could not be completed in the browser.
- [ ] Check all administration forms and public results at mobile and desktop sizes in Light, Dark and System themes with authenticated test data. The public page was inspected in the current browser; private database-backed screens and their responsive/theme behavior still need authenticated verification.

**Milestone 7 is not complete.** Application implementation and non-database checks are in place, but database and authenticated browser acceptance have not passed. Do not mark it complete until the pending checks above pass.

## Milestone 8 acceptance record

Milestone 8 adds public `/events`, `/events/[slug]`, `/notices`, and `/notices/[slug]` routes; homepage activity highlights; sitemap entries for published activity details; and protected `/admin/events` and `/admin/notices` revision, preview, and administrator-review routes. `20261016000100_events_notices.sql` adds bounded anonymous list RPCs, database-clock timestamps, private revision operations, exact-payload verification evidence, transactional publication, snapshot guards, and administrator visibility actions. The local seed continues to provide only synthetic activity records. The supplied association contact details are retained in a private site-settings draft with pending evidence and no address; they are not published.

- [x] Timed and all-day event helpers cover strict start/end boundaries, unknown end, inclusive India date ends, operational states, registration deadline/start equality, disabled registration and absent destination. Notice expiry/archive remains separate from response deadline. URL filters normalize malformed states/pages; event and notice queries have bounded server-side pagination and stable ordering.
- [x] Public pages use anonymous approved-snapshot reads, explicit projections, safe external URL handling, escaped text paragraphs, 404 for known missing detail results, and retry states for unavailable data. Detail pages receive a database clock; already-open pages refresh at known activity boundaries without using browser clock for eligibility. Cancelled/postponed states suppress registration actions, postponed retained schedules are labeled as previous schedules, and notices remain readable in Archive.
- [x] Protected workflow screens and actions reuse staff capability checks and database revision RPCs for draft, save, submit, preview, reopen, admin verification, reject, publish, unpublish and archive/unarchive. Submitted revisions are immutable until reopen; published snapshots are changed only by an admin publication RPC. Editor forms accept incomplete drafts and enforce publication rules at submit/publication. Private routes are dynamic/noindex.
- [x] Homepage highlights and sitemap details are sourced from published public snapshots only. The homepage omits empty activity sections; no production announcements were fabricated.
- [x] Focused unit tests cover date/time, registration, notice expiry, filters, date/link validation, incomplete drafts, and approved contact requirements. `npm run lint`, `npm run typecheck`, `npm run test:unit`, and `npm run build` pass. The dev server starts and public routes respond over local HTTP without Supabase credentials.
- [ ] `npm run db:start`, `npm run db:reset`, `npm run db:test`, and `npm run db:types` pass against a fresh database. `npm run db:start` reports Docker/Podman is not installed; `npm run db:test` cannot connect to `127.0.0.1:54322`. Migration syntax, RLS/grants, trigger enforcement and pgTAP workflow assertions are therefore unverified.
- [ ] Run editor → submit → admin verify/publish → anonymous visitor, event cancellation/postponement, and notice deadline/expiry journeys against an available database and AAL2 staff accounts. There are no Supabase credentials or test accounts on this machine.
- [ ] Inspect at mobile and desktop widths in Light/Dark/System, including long titles and notice content. Browser visual inspection could not be completed: the available in-app browser automation rejected its localhost URL under its browser policy, and it does not permit alternate browser automation. No visual viewport check is claimed.

**Milestone 8 is not complete.** Application implementation and non-database checks are in place. Database/security and browser journey acceptance remain pending; no production event/notice content is published. Association verification, public contact permission, account ownership and content-owner decisions also remain pending as recorded above.

## Shared UI review — 15 October 2026

The reported oversized decorative “02” and inconsistent navigation were corrected, along with shared theme contrast, responsive layout, error-state, form, and theme-persistence issues. [UI_REVIEW.md](UI_REVIEW.md) contains the route inventory, before/after images, 192 available-state checks across six widths in Light/Dark, 38 production HTTP checks, and 27 passing unit tests plus lint/typecheck/build results. The prior localhost browser restriction did not block this review. Populated database records, protected staff screens/workflows, actual 200% browser zoom, and live OS preference changes remain unverified. This UI work does not change the pending database/authentication acceptance status of Milestones 2–8.

## Supabase connection review — 18 October 2026

[SUPABASE_CONNECTION.md](SUPABASE_CONNECTION.md) records shared configuration validation, the credential-safe read-only `npm run db:check` command and an operator-only migration/grant audit. No URL/key, linked project or local database runtime was configured at verification. No existing database was reset, seeded or migrated, and no policy was disabled. Live connectivity, deployed migrations and authenticated/publication acceptance remain unverified; the status of Milestones 2–8 is unchanged.

## Supabase follow-up — 22 October 2026

The configured development project is now live-query verified. All eight migration versions match remote history; generated schema types are present and used by all three application clients. The original migration chain needed PostgreSQL ownership/schema-creation grants and a directory OFFSET correction before first application. Two forward migrations address provider-owned Auth schema access and explicit smallint schema-version arguments. See [the connection report](SUPABASE_CONNECTION.md) and [current machine-readable evidence](verification/SUPABASE_2026-10-22.json).

The 27 anonymous checks, four read-only non-staff role checks, nine read-only validator checks, and production build pass. The database has no published content yet. This does not complete populated public journeys, real staff invitation/MFA sessions, publishing/recovery acceptance, the full pgTAP suite, or concurrency tests. Milestones 2–8 remain pending their full acceptance records; no data was reset or seeded.


## Milestone 8 completion audit — 22 October 2026

[The current completion audit](milestone-8-completion.md) supersedes earlier environment/verification limitations above. Three reviewed forward migrations are applied; all eleven versions match remote history. Six hosted rollback-only suites pass 248 assertions with no fixtures/accounts left behind. Lint/typecheck, 40 unit tests, production build, 28 HTTP and 32 mobile/desktop light/dark checks pass. Real missing details return HTTP 404.

Hosted public signup is disabled and exact local callback URLs are configured. Provider email-template changes were rejected on the free/default email service; private custom SMTP setup, invitation acceptance, first-admin bootstrap and genuine MFA remain necessary. Supplied association contacts are prepared locally but **not persisted or published**. A confirmed privacy version is also needed for settings publication. Authenticated browser/freshness and simultaneous transaction acceptance remain outstanding.

**Milestone 8: implementation complete; acceptance blocked.** Do not mark it complete or start Milestones 9–12 from source code or SQL role simulation alone.
