# Milestone 8 completion audit

Updated: 22 October 2026. Scope stops at Milestone 8.

**Current status: implementation complete; acceptance blocked.** The initial findings below are retained as audit history. The final record supersedes their initial classifications. No deployment or push occurred.

This is a live checklist, not a source-code completion claim. Existing work is retained. The workspace has no Git metadata, so a Git diff/status cannot be recorded. Local environment values and operator credentials are never included in this report.

## Initial state and dependencies

| Milestone / requirement | Classification | Evidence or remaining work |
|---|---|---|
| 1: Next.js/TypeScript/Tailwind/npm foundation, scripts, shared layouts | Verified complete | Existing app and lockfile retained; production build passed on 22 October before this audit. Rerun checks after fixes. |
| 1: environment validation and credential separation | Verified complete | Shared validation, build guard, ignored `.env.local`, separate anonymous and session clients; no media secret used. |
| 2: real connection, migrations, generated schema types | Verified complete | Real table queries and eight matched migration versions recorded in `verification/SUPABASE_2026-10-22.json`. Recheck before applying changes. |
| 2: full role/RLS/transaction/security suite | Incomplete or broken | Limited anonymous/catalog/read-only checks passed. Existing pgTAP fixtures and publishing operations still need execution and repair. No reset or seed into persistent public content is permitted. |
| 3: first approved administrator and actual invitation/MFA/login/logout | Blocked | Current database query finds zero Auth users and zero staff. Approved admin display name/email requested; the invitee must privately set password and MFA. `AUTH_SETUP.md` contains the operator bootstrap process. |
| 3: direct database authorization and server guards | Incomplete or broken | Read-only non-staff checks pass; full AAL1/AAL2/editor/admin/inactive cases and genuine sessions require remaining acceptance. |
| 3: Light/Dark/System and persistence | Verified complete | Prior shared UI review and theme regression tests retained; inspect current affected pages again. OS live-switch/actual zoom acceptance remains separate. |
| 4: logo, equipment hero, navigation and core pages | Verified complete | Latest shared UI retained, including route-driven red active tab and removal of clipped About decoration. No redesign planned. |
| 4: current mobile/desktop/keyboard/empty-error rendering | Incomplete or broken | Recheck affected routes and populated fixture states; no invented public data. |
| 5: public directory, filters, pagination and detail behavior | Incomplete or broken | Live empty query works; exercise approved active/inactive fixtures, contact actions, pagination and 404/error states. |
| 6: draft/review/publish/isolation/audit/concurrency/cache refresh | Incomplete or broken | Existing architecture reused; execute workflow tests and fix actual failures. Private preview and cache behavior need acceptance. |
| 7: club/locality/settings administration | Incomplete or broken | Existing screens/RPCs retained; exercise validation, permissions, evidence invalidation and protected locality references. |
| 7: supplied association details persisted and published | Blocked | No site snapshot or open settings revision currently exists in the hosted database. Authorized admin/AAL2 publishing session is required. Do not treat the local seed draft as persisted content. |
| 8: public/staff events and notices | Incomplete or broken | Existing implementation inspected; verify requirements below and fix gaps. |

## Initial gaps identified (implementation fixes recorded below)

- Started timed events with no confirmed end are currently grouped as ongoing; ongoing must require a confirmed future end.
- Registration currently permits instructions/contact without an approved destination, omits archived state from the public event DTO, and needs a fresh server check when followed.
- Notice summary is absent from the current model/editor; notice search also omits approved official links.
- Open-page freshness relies only on a delayed router refresh; registration/deadline controls need accurate boundary behavior and bounded revalidation.
- Full database-backed tests have not passed. Existing test assertions and seed dependencies need review before use in rollback-only development transactions.

## Final acceptance record

Milestone 8 is **not complete**. Independent implementation is finished; genuine administrator/MFA sessions, real settings publication, populated browser acceptance and simultaneous transaction checks remain blocked.

### Current checklist: Milestones 1–8

“Verified complete” applies to the particular check and evidence in its row. SQL role simulation is not provider authentication.

| Requirement | Classification | Actual evidence / limitation |
|---|---|---|
| M1: existing Next.js, TypeScript, Tailwind, npm/lockfile, layouts and scripts | Verified complete | Existing stack retained; lint, typecheck, 40 unit tests and production build pass. No dependencies added. |
| M1: environment validation and credential separation | Verified complete | Existing public-key/build guards retained. Example values empty; local credentials ignored; secret key not used for editorial/auth operations. |
| M1: loading and error handling | Verified complete | Listing loading retained; protected staff error boundary added. Missing detail pages now return actual HTTP 404. |
| M2: intended project and real application reads | Verified complete | Anonymous table/RPC/database-clock queries succeed against the configured development project; 27 limited probes pass. |
| M2: migrations, objects, types, RLS and private boundaries | Verified complete | Eleven migration versions match remote history. Required columns/grants/RLS verified; generated types refreshed. Six rollback-only suites pass 248 assertions. |
| M2: fresh local replay and simultaneous transactions | Blocked | Docker/Podman/local disposable PostgreSQL runtime unavailable. No reset or persistent test seed used on the hosted project. |
| M3: server/database membership, activity, role and AAL checks | Verified complete | Anonymous HTTP guards plus actual DB-role allow/deny tests for non-staff, inactive, AAL1, editor and admin conditions pass. Fresh provider lookup now fails closed on errors. |
| M3: first administrator preparation | Verified complete | User approved a named administrator. Personalized ignored operator SQL requires a confirmed invitation, refuses conflicting memberships and records an audit entry. No access assigned yet. |
| M3: hosted invitation-only configuration | Verified complete | Public signup disabled and both exact local callback URLs configured. Public Auth settings and remote drift rechecked; unrelated settings preserved. |
| M3: provider invitation/recovery templates | Blocked | Provider returned HTTP 400 for template editing on this free project/default email provider. Templates prepared; custom SMTP or suitable provider plan required. No paid plan change made. |
| M3: genuine invitation, password setup, MFA, sessions, login/logout/recovery/revocation | Blocked | Hosted Auth users/staff remain zero. Invitee must accept and privately set password/MFA. SQL claims do not prove these flows. |
| M3/M4: Light/Dark/System persistence and keyboard use | Verified complete | 32 current production-browser layout checks; System persists after reload and follows the current OS scheme. Menu/dropdown keyboard access, Escape and focus return verified. |
| M3/M4: actual OS live switch and 200% browser zoom | Blocked | Available browser controls expose viewport sizing, not OS appearance or actual browser zoom. No equivalent claim made from viewport resizing. |
| M4: core pages, navigation, logo, hero, footer and heading hierarchy | Verified complete | Production HTTP/browser checks pass. Existing selected assets and active navigation retained. No clipped decoration, document overflow or broken images in checked views. |
| M4: approved-only content and honest unavailable states | Verified complete | Anonymous public clients retained; malformed settings/failures now show unavailable states. Contact distinguishes unavailable from pending publication. No fabricated records/counters imported. |
| M5: search/locality/URL state, bounded stable pagination | Verified complete | 22 directory assertions and normalization unit tests cover filtering, literal wildcard/injection input, active-only lists, public projection and pagination. |
| M5: inactive/unpublished/archived club behavior | Verified complete | DB fixtures verify retained inactive published details and discovery omission; unpublished denial; actual missing detail HTTP 404. |
| M5: populated approved club browser/contact journey | Blocked | No approved real clubs exist. Populated fixture behavior tested in DB rollback transactions, not persistently published for screenshots. |
| M6: draft/save/submit/reject/reopen/publish, freeze and history | Verified complete | 64 editorial assertions plus activity workflow assertions pass with real DB roles. Approved snapshot remains unchanged during drafting/review. |
| M6: one open revision and optimistic version conflicts | Verified complete | Existing open revisions reused; stale/NULL versions rejected. Activity entity/revision lock ordering aligned. Simultaneous execution remains separately blocked. |
| M6: atomic evidence, snapshot, version and audit | Verified complete | Tests cover exact-version approval, latest denial, reopened approval invalidation, missing permission denial and forced final audit failure rolling back snapshot/history. |
| M6: private previews and evidence isolation | Verified complete | Private no-store/noindex guards retained; complete escaped payload previews added. Detailed evidence stays administrator-only. Anonymous protected requests redirect to login. |
| M6: browser publication/cache-refresh acceptance | Blocked | Post-commit invalidation implementation fixed to report refresh failure accurately. Actual authenticated browser publication/cache-failure journey requires genuine AAL2 access. |
| M7: club/locality/settings DB administration | Verified complete | Role checks, locality creation/referenced-disable protection, review permissions, settings draft/save/submit/publish, public snapshots and audit tested. |
| M7: confirmation validation and material approval invalidation | Verified complete | Date/contact/schedule/site validators tested. Hash + revision-version binding and ordered latest decisions reject stale/withdrawn approval. |
| M7: authenticated administration usability | Blocked | No real staff session; authenticated screens not represented as browser-verified. |
| M7: supplied association settings persisted/published | Blocked | No hosted settings revision/snapshot exists. One approved source is implemented; local contact preparation omits unconfirmed address. Actual AAL2 publication and a confirmed privacy version required. |
| M8: event/notice public and protected routes/workflows | Verified complete | Existing architecture extended; 71 activity assertions, domain tests, route checks and empty-state browser checks pass. |
| M8: India timed/all-day dates, inclusive end, grouping and statuses | Verified complete | Unit/DB boundary tests cover confirmed ongoing ends, separate Started group, Past ordering/pagination, operational overrides and archive/list separation. |
| M8: registration eligibility and fresh server redirect gate | Verified complete | Requires approved HTTPS destination, scheduled/published/unarchived state and strict start/deadline boundaries. Gate rereads approved data/database clock and is no-store; missing event gate returns 404. |
| M8: populated open-page deadline/freshness browser behavior | Blocked | Client expiry removal, boundary/focus/visibility refresh and 60-second polling implemented. Real populated timing/network/browser acceptance pending. Unit tests do not replace it. |
| M8: notice summary/body/issue date and separate response/visibility dates | Verified complete | Summary added through model/editor/review/publication/snapshot/projection/metadata; escaped paragraphs and official links retained. DB tests verify expiry equality, passed response deadline and no-expiry cases. |
| M8: archive/unpublish and retained public detail | Verified complete | DB fixtures verify readable archives, discovery omission and denial after unpublish. Actual missing routes return 404. |
| M8: optional existing approved cover reference | Verified complete | Editor offers published/unarchived metadata; DB rejects unavailable references. No approved media exists here; uploads/delivery/media expansion remain M10. |
| M8: form/preview/review implementation | Verified complete | Shared input parser, accessible inline errors retaining invalid input, date-mode fields, unsaved reload warning, pending controls, complete preview and visible private review decisions implemented. Real authenticated usability remains blocked. |
| M8: final editor → admin → anonymous populated browser journey | Blocked | Real staff/MFA and approved content required. No fictional events/notices persistently published to satisfy screenshots. |

### Fixes completed

- Corrected unknown-end grouping and descending Past pagination; added Started filter and accurate normalized-filter feedback.
- Required approved registration destination; added archive/publication fields, fresh redirect gate, client expiry removal and bounded page refresh.
- Added notice summary throughout the existing workflow and restored official links in notice search. Existing approved bodies are not rewritten.
- Fixed club payload ambiguity, hashing schema permission, notice JSON length cast and locality identifier ambiguity.
- Bound new review decisions to the exact submitted revision version, with ordered latest decisions. Old evidence is preserved and requires fresh review; it is not silently approved.
- Rejected NULL optimistic-version bypasses; aligned activity lock order; missing club permissions now return false rather than SQL NULL.
- Improved private previews, review feedback and post-commit refresh-failure reporting; added formatted phone display without changing destinations.
- Restricted loading boundaries to listing route groups so missing details return HTTP 404. Preserved the current logo, equipment hero and navigation.
- Tightened hosted signup/callback configuration and prepared callback email templates and first-admin bootstrap.

### Migrations actually applied

1. `20261022101855_milestone_8_acceptance_fixes.sql`
2. `20261022102205_publishing_validation_dependencies.sql`
3. `20261022102716_revision_bound_review_approval.sql`

All eight earlier migrations were retained. Generated types refreshed after schema changes. Post-test state: zero Auth users, staff, public club/event/notice/settings snapshots, private revisions and audit events; pgTAP not persistently installed. Fixtures/extensions rolled back; no user data was reset or deleted.

### Verification evidence

| Check | Result | Evidence |
|---|---|---|
| `npm run lint` | Pass | ESLint exit 0 |
| `npm run typecheck` | Pass | Route generation + strict TypeScript exit 0 |
| `npm run test:unit` | 40/40 pass | Date/contact/validation/auth/theme/config rules |
| `npm run build` | Pass | Production build with registration gate and isolated listings |
| `npm run db:check` | 27 limited probes pass | Real anonymous table/RPC/clock reads and denials |
| `npm run db:test:linked` | 248 assertions / 6 suites pass | [Workflow evidence](verification/DATABASE_WORKFLOWS_2026-10-22.json) |
| Post-test catalog/state | Pass | [Database state](verification/DATABASE_STATE_2026-10-22.json) |
| `npm run check:routes -- http://127.0.0.1:3001` | 28/28 pass | [HTTP evidence](verification/HTTP_2026-10-22.json) |
| Responsive light/dark layouts | 32/32 pass + 8 final activity rechecks | [UI evidence](verification/UI_2026-10-22.json), [screenshots](verification/milestone-8-ui/) |
| Hosted Auth configuration | Signup/callback verified; templates blocked | [Provider evidence](verification/AUTH_PROVIDER_2026-10-22.json) |
| Real staff/MFA and simultaneous transactions | Not verified | Account/provider and disposable-runtime blockers above |

Database assertions: 22 directory, 64 editorial, 71 activity, 39 foundation, 26 settings and 26 staff. These use PostgreSQL roles and synthetic claims inside rollback transactions; they do not perform provider sign-in/MFA or simultaneous transactions.

A stale generated Next dev validator initially referenced moved route files; it was removed and the build regenerated successfully. One full-page mobile screenshot capture failed; viewport capture succeeded. Neither failed attempt is counted as passed.

### Files changed

- `package.json`, `.env.example` (cleared to empty placeholders); new `scripts/check-routes.mjs`, `scripts/test-linked-database.mjs`, `scripts/lib/sql-statements.mjs`. Lockfile/dependency versions retained. `.env.local` unchanged.
- Domain `events-notices.ts`, `activity-form.ts`, `site-settings.ts`; auth `staff-context.ts`.
- Public data `activities.ts`, `public-content.ts`; admin data `activities.ts`, `activity-actions.ts`, `club-revision-actions.ts`.
- Admin activity editor/preview/review components; public activities/freshness/registration/loading components; shared footer.
- Public layout/Home/Contact/notice detail, registration route and CSS; club/event/notice listing page moves/loading groups. Broad public loader moved to shared component.
- Staff event/notice revision/preview pages, event creation page and protected error boundary.
- Three migrations above, all six pgTAP suites, state verification SQL, generated types and activity unit tests.
- Supabase config/invite/recovery templates; README, Auth/milestone/database/connection documentation and dated evidence artifacts.
- Personalized bootstrap/contact preparation stays under ignored `supabase/.temp/`, not application source.

### Exact remaining user/operator steps

1. Configure a verified custom SMTP sender privately in Supabase. The provider rejected template editing on the current default service; no subscription change made. Do not paste SMTP/API credentials here.
2. Apply prepared callback templates and invite the approved first administrator through the provider console. Invitee accepts and privately sets password. Trusted operator applies the prepared bootstrap after confirmation; invitee privately enrolls/verifies TOTP.
3. In that genuine AAL2 session, reuse/create the site-settings revision, load prepared approved contact values, preserve any approved address and supply an association-approved privacy version. Submit/review/publish, then verify Contact/Home/footer/editor reload from the same source. **Supplied contacts are not yet live or published.**
4. Exercise real admin/editor/non-staff login/logout/recovery, populated responsive workflows, open-page registration/notice boundaries and publication freshness using approved facts or disposable isolated fixtures.
5. Run fresh full-stack and actual simultaneous transaction tests when a disposable Docker-compatible runtime is available; finish OS-switch/200% zoom checks with suitable controls.

See [AUTH_SETUP.md](AUTH_SETUP.md) for the secure sequence. No fake Auth session, password/MFA workaround, media-secret reuse or policy weakening is used. Milestones 9–12 remain unchanged.

### Run locally

```powershell
cd D:\RDTA
npm ci
npm run dev
# Open http://localhost:3000
npm run lint
npm run typecheck
npm run test:unit
npm run db:check
npm run db:test:linked
npm run build
npm run start
npm run check:routes -- http://localhost:3000
```

Stop `dev` before `start` on the same port. Linked DB tests refuse any project other than the configured, linked `rdta-website-dev` and never reset it.
