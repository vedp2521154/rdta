# Technical Architecture and Implementation Specification

> **Historical architecture:** this specification describes the original Supabase backend. The active website backend is Convex; see [the current migration record](CONVEX_MIGRATION.md) and [Convex setup](AUTH_SETUP.md).

## Ranchi District Taekwondo Association Website

| Document control | Value |
|---|---|
| Version | 1.2 — approved appearance modes added |
| Revised | 12 October 2026 |
| Status | Technical implementation baseline; production identity, budget and policy decisions pending |
| Companion | [Product Requirements Document](PRD_Ranchi_District_Taekwondo_Association.md) |
| Coverage | PRD FR-01–FR-11 and NFR-01–NFR-10 |
| Architecture | One Next.js application with Supabase PostgreSQL, Auth and private Storage |
| File correction | The original filename used `Ranch`; this companion uses the consistent `Ranchi` spelling |

This is a design specification, not evidence that a working application or security policy has already been implemented. Requirements must be verified against migrations, deployed configuration and tests. Framework/package APIs and provider plans must be checked when implementation starts.

## 1. Changes from version 1.0

| Gap | Correction |
|---|---|
| Role and MVP ambiguity | Editors draft; admins publish; admin required; forms/coaches/program pages/PDF uploads deferred |
| RLS treated as protecting both rows and private fields | Public snapshots contain public fields only; private notes/evidence/staff metadata are separated |
| Editing a published entity could expose a draft | Private revision workflow plus approved public snapshot |
| Public bucket/draft handling too permissive | Private bucket for all uploads; published variants delivered through a checked endpoint |
| No cross-reference withdrawal design | Current media approval checked at delivery; references removed/replaced everywhere |
| Session refresh/caching insufficiently specified | Separate anonymous public client and per-request authenticated client; no shared caching of staff responses |
| Status and dates inconsistent | Independent publication, archive and real-world state; explicit timed/all-day rules |
| Admin login nested under protected layout | Login and protected dashboard use different route groups |
| Database deployment occurred after dependent app deployment | Expand migration first, then compatible app, then later cleanup |
| Backup plan did not clearly include object bytes | Separate database and Storage backups with a tested combined restore |

## 2. Chosen stack and boundaries

| Layer | Baseline | Rationale |
|---|---|---|
| Application | Next.js App Router, React Server Components by default | Public rendering and protected admin in one deployable app |
| Language | TypeScript, strict mode | Typed domain contracts and safer rendering |
| UI | Tailwind CSS; selected accessible shadcn/ui primitives; Lucide if needed | Consistent design without a large UI framework |
| Database | Supabase PostgreSQL | Relational public records, private revisions and transactional publishing |
| Auth | Supabase Auth and `@supabase/ssr` | Managed staff authentication, server-side verification and MFA |
| Data access | `@supabase/supabase-js`, generated database types | Avoid a second ORM/connection-pool layer for MVP |
| Input schemas | Zod plus database constraints/privileged-operation validation | User-friendly validation and enforcement against direct API calls |
| Images | Supabase private Storage; Node runtime image decoding/processing such as Sharp | Private originals and controlled derivative generation |
| Hosting | Vercel, subject to approved plan/terms | Managed Next.js deployment; alternative compatible host requires a recorded decision |
| Source/CI | GitHub and one committed package lockfile | Repeatable builds, migrations and review |
| Tests | Vitest, focused component tests, Playwright, axe, Supabase database tests/pgTAP | Business rules, public journeys and allow/deny coverage |
| Monitoring | Host logs plus a selected uptime/error alert channel | Named maintainer receives actionable failures |

Select compatible stable versions during setup, record them in the lockfile and deployment notes, and review updates deliberately. Do not put guessed “latest” version numbers into this specification.

No separate Express/NestJS server, Redis, Elasticsearch, queues, realtime subscriptions, payment provider, student database or AI API is needed for P0. No MongoDB integration is required. Supabase is a baseline design choice, not a claim that a database has been provisioned.

P0 includes Home/About/Contact/Privacy, Clubs, Events, Notices, Achievements, Gallery and editorial administration. Training/coaches pages, stored enquiries, uploaded PDFs and analytics remain P1. Basic approved leadership and coach descriptions fit into About/club content without separate directory tables.

## 3. Application and trust boundaries

```mermaid
flowchart TD
    B["Public browser"] --> P["Public pages and media delivery"]
    S["Invited staff browser"] --> A["Protected editorial application"]
    P --> D["Published public snapshots"]
    P --> M["Private Storage: approved variants only"]
    A --> V["Verified identity, active role, MFA"]
    V --> F["Restricted database operations"]
    F --> R["Private revisions, evidence and audit"]
    F --> D
    V --> M
```

Public content queries use an anonymous, publishable-key client with no staff cookies. Staff paths use a request-bound session client. Image processing/delivery uses a separate server-only privileged media client as specified in §8; it is not the public content-query client. Public rendering never changes behavior because an administrator happens to be signed in: it always returns the same approved public snapshot.

Internal verification notes, consent evidence, staff IDs, originals and editorial versions are not components of a public record. Keeping them out of the public database projection is stronger than merely choosing not to show them in the UI.

## 4. Routes and frontend behavior

| Route family | Rendering/data policy | Behavior |
|---|---|---|
| `/`, `/about`, `/contact`, `/privacy` | Server-rendered approved settings/content | Cached public content only; no personalized session response |
| `/clubs`, `/clubs/[slug]` | Server-rendered public snapshots | `q`, `locality`, `page`; active listings; inactive detail labelled |
| `/events`, `/events/[slug]` | Server rendering with current-time grouping | Upcoming/ongoing/past/cancelled/postponed and accurate CTA boundaries |
| `/notices`, `/notices/[slug]` | Server rendering with current-time expiry/deadline evaluation | Current/archive and shareable notice content |
| `/achievements`, `/gallery` | Paginated public snapshots | Approved records and media only |
| `/media/[assetId]/[variant]` | Checked streaming GET, no shared cache | Deliver only current approved processed image variants |
| `/admin/login`, recovery and MFA setup/challenge | Dynamic; private/no-store; noindex | Minimal authentication/onboarding state |
| `/admin` and protected screens/preview | Dynamic; private/no-store; noindex | Verify current staff authorization for every read/action |
| Auth callback | Dynamic; no-store | Exchange provider code; accept only allowlisted internal return path |
| Missing/withdrawn slug | Proper HTTP 404 | Helpful public navigation, no draft existence details |

Use Server Components for public records; Client Components for navigation, gallery viewer and editorial interactions. Directory uses a GET form so search/filter still works without JavaScript. Progressive enhancements must not remove the baseline journey.

Use one navigation/contact-link component family. Filter and pagination changes preserve the other query parameters. Unknown filters return a documented empty/reset state; malformed or excessive query parameters are normalized/rejected consistently.

### Login/layout arrangement

| Filesystem grouping | Route produced | Protection |
|---|---|---|
| `src/app/(staff-auth)/admin/login/page.tsx` | `/admin/login` | Public login page; never inside dashboard guard |
| `src/app/(staff-auth)/admin/mfa/page.tsx` | `/admin/mfa` | Signed-in minimal challenge/setup; no editorial data at AAL1 |
| `src/app/(staff-auth)/admin/recovery/page.tsx` | `/admin/recovery` | Supported account recovery flow |
| `src/app/(staff-protected)/admin/layout.tsx` | Protected `/admin/*` layout | Verified identity, active staff, AAL2 |
| `src/app/(staff-protected)/admin/page.tsx` | `/admin` | Dashboard |
| `src/app/auth/callback/route.ts` | `/auth/callback` | Strict redirect allowlist and no-store |

Route groups do not create URL segments. Do not define conflicting route files. A layout guard improves navigation but never replaces action/database checks.

## 5. Data design: approved snapshots and private revisions

### 5.1 Schema boundaries

Use an exposed `public` schema only for public-field snapshot tables and carefully granted RPC wrappers. Use a non-exposed `private` schema for editorial data, staff permissions, evidence, media object registry and audit. Revoke unnecessary default schema/table/function grants; do not rely on the schema name alone as protection.

Enable RLS on every table in any exposed schema. Apply explicit grants and allow/deny policies in the same migrations. RLS filters rows; it does not make internal columns disappear from an otherwise readable row. Avoid storing private information in snapshot tables at all. [T1]

Public queries use explicit field lists and DTOs. Never serialize entire staff records or privileged RPC results into public React props, JSON, metadata, sitemap entries or analytics. [T5]

### 5.2 Shared public snapshot fields

For public content entities, use UUID `id`, stable unique `slug` where applicable, `publication_state` (`published`, `unpublished`), `is_archived`, `public_version` integer, `published_at`, and `updated_at`. These timestamps are public-safe; audit actor IDs are not stored here.

Draft is a **revision state**, not a live content state. A new unpublished entity can exist solely in the private registry until first publication. Archived published records disappear from default listings but can retain historical detail access. Unpublished rows are denied publicly and excluded from sitemap.

Keep real-world club/event state in separate fields. A published cancelled event stays public with its cancellation notice; it must not be denied merely because `event_state != scheduled`.

### 5.3 P0 public entities

| Table | Principal public fields | Constraints/notes |
|---|---|---|
| `public.localities` | `id`, `label`, `slug`, `enabled` | Administrator-maintained normalized labels; no private owner/contact |
| `public.clubs` | `name`, `locality_id`, `address`, `phone_e164`, `whatsapp_e164`, `email_public`, `directions_url`, `description`, `joining_instructions`, `schedule`, `eligibility_text`, `coach_summary`, `cover_media_id`, `club_state`, `last_verified_on` | `club_state`: active/inactive; date-only verification; publication requires approved location, contact and private verification |
| `public.events` | `title`, `summary`, `body`, `event_type`, `date_mode`, timed/all-day fields, `timezone`, venue/address/map link, eligibility, public contact, `event_state`, `status_note`, registration fields, `cover_media_id` | Operational state scheduled/postponed/cancelled/completed; time-mode checks; registration enabled flag independent of publication |
| `public.notices` | `title`, `category`, `body`, `issued_on`, `response_deadline_at`, `visibility_expires_at` | Deadline is not visibility expiry; uploaded attachment columns not required in P0 |
| `public.achievements` | `title`, `subject_type`, `approved_subject_name`, `event_name`, `date_precision`, `event_date` or `event_year`, `venue`, `category`, `result`, `description`, `media_id` | subject association/team/individual; exactly one date mode; no private result evidence |
| `public.media_assets` | `id`, approved title/caption/alt text/decorative flag/category/date if known, `public_version`, available-variant labels, publication fields | No original path, uploader ID, consent identity or internal evidence; no URL to originals |
| `public.site_content` | Singleton approved name, About/mission/history, approved affiliation wording, public contact/address, social links, brand references, privacy text/version | Public values only; changes use revisions/admin publishing |

`site_content` can use a bounded typed JSON object for grouped text and links. Validate its key set; do not use it as an unrestricted secret/configuration store. Domain and runtime secrets are deployment configuration, not editable content.

Schedule is a bounded structured list of weekday/time ranges and a note, all interpreted in Asia/Kolkata. Do not accept an arbitrary unbounded JSON schedule. P0 uses eligibility text rather than age filters; age filtering is deferred until consistent data exists.

### 5.4 Private entities

| Table | Purpose and fields |
|---|---|
| `private.staff_accounts` | Auth UUID, display name, role (`admin`, `editor`), active flag, provisioning/revocation timestamps; no public directory |
| `private.content_entities` | UUID, allowlisted content kind, current published version, fact owner, verification/approval state; registry for new records and typed revision ownership |
| `private.content_revisions` | Entity UUID, content kind, schema version, validated typed JSON payload, base public version, revision number, revision state, author/decision identities and timestamps, rejection reason |
| `private.content_evidence` | Entity/revision or asset reference, verification source, permission basis/status, evidence reference, approval identity/date; administrator-only detail access |
| `private.media_objects` | Asset UUID, exact private bucket paths, content hash, MIME, byte/pixel sizes, derivative paths, processing state and error code; no public original access |
| `private.audit_events` | Actor UUID, entity/revision, action, timestamp, safe changed-field summary; append-only by application operations; no full body/consent documents |

A generic revision payload reduces duplicated draft tables for this small CMS. It must be a discriminated, bounded schema for each entity kind, with explicit database publication branches. This is not permission to write arbitrary JSON or construct dynamic SQL from a table name in a request.

The registry supplies a real foreign-key target for revisions/evidence. Public entity IDs match registry IDs; publishing checks the kind. Public media references use actual `media_assets` foreign keys where possible. For a withdrawn reference, rendering still verifies current media publication and uses a placeholder/omits it.

No P0 `students`, `coaches`, `programs` or `contact_submissions` table. Add only alongside an approved P1 requirement/migration.

### 5.5 Constraints and indexes

- UUID primary keys; unique slug indexes per entity; UTC `timestamptz` for instants and `date` for local dates/year precision.
- Foreign keys for localities, referenced public media and private registry/revisions; no cascading deletion that silently removes historical public content.
- Reserved/bounded slug format; `lower`/normalization ensures case-stable uniqueness.
- `public_version` increments only during authorized publication or withdrawal; trigger/database logic maintains trusted timestamps and actors privately.
- At most one open revision (`draft` or `submitted`) per entity for P0. Enforce with a partial unique index; conflicts surface as editable application errors.
- Index directory ordering/filter fields; events date/state fields; notices expiry/issue dates; media category/order. Use `pg_trgm` name-search indexing only after representative query measurements justify it.
- CHECK constraints prevent invalid modes, reversed date ranges, excessive field lengths and contradictory registration state. Privileged publication operations additionally validate evidence and cross-table requirements.
- Slug changes are avoided after first publication. Correct minor spelling in titles without changing URLs. If a rename is necessary, an admin-managed redirect record is reviewed and tested; no guessing redirects to other clubs.

## 6. Editorial workflow and transactional publication

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> Submitted: staff submits
    Submitted --> Draft: staff reopens for edits
    Submitted --> Rejected: admin rejects
    Submitted --> Published: admin validates and publishes
    Rejected --> Draft: revise
    Published --> [*]
```

A Published revision is an immutable history item. Editing live content creates a new Draft based on its `public_version`. Superseded historical revisions remain private until the retention policy removes them. A new draft can use a prior version as its starting point, but must be reviewed again.

### Publication operation

1. Server action verifies identity, active staff role, MFA and input shape.
2. Call one allowlisted publication RPC with the authenticated user session.
3. Database operation rechecks active administrator/AAL2, locks entity/revision, and verifies expected base version and Submitted state.
4. Validate public-field payload, evidence approval, contact/time rules and referenced media availability. Recheck that approval matches this revision/content.
5. In one transaction, replace/create the typed public snapshot, increment public version, mark the revision Published, update registry and append audit metadata.
6. Commit. Then invalidate dependent public caches and return publication result.

Media approval is bound to the exact processed content hash/version and approved metadata revision. Replacing bytes, changing the approved public identity/caption materially, or reusing permission outside its recorded scope requires fresh review. The `approve_media` contract publishes the reviewed media metadata/version atomically; a generic permission boolean supplied by staff cannot activate delivery.

No client may directly update a public snapshot. Editors cannot alter an already approved snapshot even through the Supabase REST/RPC interface. Sensitive fields are not trusted merely because an editor provided `approved=true`.

All save/submit/publish operations accept a revision/base version for optimistic concurrency. Return a conflict if it changed; never silently apply last-writer-wins to content review. A database transaction handles the publish race, not just a disabled button.

### Withdrawal and archiving

- **Unpublish:** administrator sets public visibility off atomically and audits; public detail returns 404.
- **Archive:** administrator hides listing entry while retaining approved historical detail/sitemap eligibility if still published. Hide archived records from homepage previews.
- **Club inactive:** separate operational change; no enrollment CTA on retained detail.
- **Event cancelled:** separate operational change; shared URL remains public, registration off.
- **Event postponed:** distinct operational state, not cancellation; registration off and original dates clearly labelled until revised dates are approved.
- **Media withdrawn:** atomically disable public asset visibility, block derivative delivery and flag references for cleanup; rendering immediately falls back instead of showing a broken image.

## 7. Authorization, authentication, and database operations

### 7.1 Capability matrix

| Capability | Anonymous / ordinary authenticated user | Active editor at AAL2 | Active admin at AAL2 |
|---|---:|---:|---:|
| Read public published snapshots | Yes | Yes | Yes |
| Read/create/update editorial drafts | No | Yes, association-wide | Yes |
| Submit/reopen a revision | No | Yes | Yes |
| Publish/reject/unpublish/archive | No | No | Yes |
| View detailed permission/evidence records | No | No; approval flag only | Yes |
| Upload/process private image | No | Yes | Yes |
| Approve/withdraw/hard-delete image | No | No | Yes |
| Change official settings/localities | No | No | Yes through controlled operations |
| Manage roles/activation | No | No | Yes, with last-admin protection |

Authentication alone is not staff membership. No public signup or anonymous Auth-user feature. The profile is provisioned separately after invitation.

### 7.2 Session verification

Use the supported Supabase SSR client and refresh integration for the selected Next.js version. Current official guidance uses `getClaims()` for verified identity and `getUser()` when a fresh Auth-user lookup is needed; do not authorize from the unverified user object returned by `getSession()`. [T3]

Role and active state come from the authoritative staff table, not user-editable Auth metadata or a cached role claim. A genuine verified token at AAL2 is required for editorial access. A limited access-context operation may reveal only the signed-in user's own provisioning/MFA-needed state at AAL1 to support onboarding.

Use provider-supported cookie settings; require HTTPS and secure/SameSite behavior as appropriate to the integration. Do not promise all Supabase browser-managed cookies are HttpOnly: configure according to the SSR package and mitigate XSS with escaping, constrained rich text and tested headers.

Responses that refresh a session or set cookies must never be stored in a shared CDN cache. Protected reads/previews/actions are dynamic, private and no-store. Public content caches use no staff cookie/session data. [T3]

### 7.3 Database enforcement strategy

- Public snapshot SELECT grants go only to the required roles; RLS permits approved published records, including correctly labelled historical/cancelled items.
- Revoke direct INSERT/UPDATE/DELETE on public snapshots from `anon` and `authenticated`. Changes happen through narrow RPC functions.
- Private schemas/tables are not exposed to the Data API and have no direct client grants. Staff reads/writes occur through purpose-specific RPCs; detailed evidence RPCs are admin-only.
- RLS/Storage policies use a fixed, privileged helper that checks `auth.uid()`, active staff and MFA from verified claims where needed. Protect its execution/search path and avoid policy recursion through the staff table.
- Wrappers for privileged operations may use `SECURITY DEFINER` only where required. Use an empty/fixed safe search path, fully qualified objects, no dynamic user-controlled SQL, and an explicit role/MFA/operation check inside each function. Revoke default `PUBLIC` execution and grant only required wrappers. [T8]
- The function owner is an operationally controlled non-login role where supported, with only needed privileges; privileged RPCs do not become arbitrary database-admin tools.
- Do not create public views over private data. If a future public view is added, use invoker semantics where supported, deliberate grants and RLS tests; views can otherwise bypass intended row policies. [T1]
- Test ordinary authenticated users with no staff row, inactive staff and AAL1 separately from valid editors/admins.

The narrowly privileged DB operation is an intentional trust boundary. It must enforce all rules needed to prevent bypass when called directly without the Next.js app. Server-side Zod validation alone is insufficient.

### 7.4 Operation contracts

| Operation family | Caller | Required guarantees |
|---|---|---|
| `get_access_context` | Signed-in account | Only own minimal membership/MFA state; no staff/evidence directory |
| `list_admin_content`, `read_revision`, `preview_revision` | Active AAL2 staff | Private response; bounded fields; no evidence details for editor |
| `save_revision`, `submit_revision`, `reopen_revision` | Active AAL2 staff | Typed payload, expected version, allowed state; audit server-derived actor |
| `publish_revision`, `reject_revision`, `set_visibility` | Active AAL2 admin | Review/evidence/media checks, transaction, version conflict handling |
| Media upload registration | Active AAL2 staff | Exact original-path ownership, quotas and no overwrite |
| Processing finalization/media-path resolution | Server-only privileged media subsystem | Trusted decoder results or current publication check; no direct staff/anonymous execution |
| `approve_media`, `withdraw_media` | Active AAL2 admin | Permission record, current asset version, dependency check and audit |
| `change_staff_access` | Active AAL2 admin | No self-elevation path; serialize last-admin check; record actor and change |

Names are suggested contracts, not mandatory exact SQL identifiers. Each contract needs a migration and tests before use.

### 7.5 Provisioning and recovery

An association-authorized provider project owner invites the first user through the administrative console, provisions the initial admin role through a documented privileged setup procedure, and records the action. The invited user verifies email and enrolls MFA before accessing editorial content.

The first administrator still needs an operator-reviewed bootstrap. Later staff invitations are implemented in `/admin/staff` using a dedicated server-only Auth Admin key and an AAL2-protected database operation. Role/activity changes use the protected DB contract. The media subsystem's separate provider secret must never be used for account management or routine editorial queries. Never let a signup/profile trigger assign admin from user metadata.

Serialize access-management changes and prevent disabling/demoting the last active administrator. Deactivation blocks the next database/storage protected operation even if a token remains valid; completed in-flight operations are audited. Recover lost access using association-controlled provider accounts and a documented verification procedure.

## 8. Media pipeline and controlled delivery

### 8.1 Bucket policy

Use a **private** Storage bucket for originals and derivatives. A public bucket allows anyone with its URL to retrieve objects regardless of row-level publication intent; it is unsuitable for drafts/permission material. [T2]

Recommended object classes: immutable original; processed preview/derivatives; separate protected evidence documents only if required for the approved evidence workflow. Originals/evidence never get anonymous SELECT permission.

- Staff uploads are allowed only to a server-registered original path with their verified role/MFA and file-size/MIME limits. Original uploads are insert-only; replacement creates a new asset/version.
- Staff cannot write processed derivative paths or overwrite published variants. Processing Ready state, hashes and derivative registration are writable only by the trusted server processor.
- Anonymous Storage SELECT is denied for all objects, including approved variants. The public image route is the sole first-party delivery path; the server resolves only currently published variants.
- Staff preview/download policies are limited to registered review objects and active AAL2 membership. Delete/move/update is restricted to approved cleanup operations and cannot bypass the media lifecycle.
- Use exact asset IDs/variant keys, not obscure filenames, as the authorization input.

### 8.2 Upload and processing

1. Staff starts an upload; server verifies active AAL2 membership and registers an asset/path.
2. Upload directly to private Storage using the authenticated SDK/policies, avoiding an oversized request through a hosting function.
3. A Node-runtime processing endpoint first rechecks active AAL2 staff and upload ownership, then uses the isolated server-only privileged media client to read only the registered object, check byte signature/size and decode under pixel/memory/time bounds.
4. Reject corrupt images, MIME mismatch and unsupported animation; do not trust the extension or declared browser MIME alone.
5. Strip EXIF/GPS; generate WebP/JPEG-compatible variants at bounded widths, for example 480/960/1600px without enlargement. Store immutable versioned paths, hashes and dimensions.
6. A service-only finalization operation registers trusted derivatives/hash/dimensions and marks processing Ready; staff cannot call it or forge those fields. Staff supplies alt text, caption, category and source/permission information. Only administrator approval makes it public.

The processor and delivery module use a server-only Supabase secret/service credential because normal staff tokens cannot be distinguished from direct SDK requests by Storage RLS. Allowing staff to write derivatives or mark processing Ready would let them bypass server-side decoding. Keep the credential in a module imported only by the media handlers; it bypasses RLS and is therefore a deliberately privileged boundary, not a least-privilege provider key. Validate every input before using it, accept asset IDs instead of object paths, restrict each operation to registered objects, and test that unauthorized requests never reach privileged reads/writes. Routine editorial operations continue to use the user's JWT and restricted database contracts.

P0 limits: JPEG/PNG/WebP; ≤6 MiB and ≤12 megapixels; one file per operation. Enforce per-user upload volume/storage budget in the server/registry so repeated individually valid uploads cannot exhaust storage. Abort partial processing safely; mark retryable failures and clean orphan objects after a 24-hour grace period when not referenced.

Use Node runtime for the chosen image decoder; verify the selected host's memory, request and execution limits at setup. If processing cannot fit the approved hosting limits, change the processing approach through an ADR before launch; do not assume an unbounded function can decode camera originals.

Private preview uses an authenticated streaming endpoint or an admin-scoped signed URL with ≤60-second lifetime. Never use a draft signed URL as permanent public content or log it to analytics.

### 8.3 Public delivery and withdrawal

`GET /media/[assetId]/[variant]`:

1. Validate asset UUID and allowlisted variant.
2. Use a service-only resolver that checks current published media state and registered processed object; reject draft/withdrawn/unrecognized variants with 404. Never return a path for an original or evidence object.
3. Fetch that exact processed object using the isolated privileged media client and stream with verified image MIME, `X-Content-Type-Options: nosniff` and `Cache-Control: no-store`. Do not sign a public download URL or redirect the visitor to Storage.
4. Send no staff cookies and no private path/evidence information.

Do not place the response in a shared cache or behind the default persistent Next.js image-optimizer cache. Use processed `picture`/`img` responsive variants, or `next/image` with `unoptimized` and explicit dimensions, so a cached optimized copy does not bypass withdrawal checks. Browser-loaded pixels and outside copies cannot be recalled.

This sacrifices some CDN efficiency for predictable removal of identifiable public photos. Monitor delivery bandwidth/latency; a later cache design must preserve an agreed removal bound and test cache purging before adoption.

On withdrawal, media approval/publication changes atomically. New requests fail, and content/gallery rendering omits all asset references within the 60-second target. Never hard-delete first and leave broken foreign-key references. Cleanup of originals/derivatives and evidence follows the approved retention policy; backups expire on their separate schedule.

## 9. Date, status, directory, and link rules

### Event time model

| Mode | Fields | Validation/effective range |
|---|---|---|
| Timed | `starts_at`, optional `ends_at`, `timezone='Asia/Kolkata'` | `timestamptz`; end > start; local input converted to an actual instant |
| All-day | `start_on`, `end_on` inclusive, same timezone | date-only; end ≥ start; effective range start midnight through midnight after end date in India time |

Exactly one mode is populated. An unknown timed end uses start as the grouping cutoff: it stops being Upcoming at start, and detail explicitly says the event has started/end is unconfirmed rather than falsely labelling it finished. Explicit completed/cancelled/postponed state overrides opportunity display. Cancelled/postponed records do not also appear in Past merely because the previous date passed. A postponed event retains its prior dates as labelled history until approved replacement dates return it to Scheduled.

Registration-open predicate:

```text
published AND NOT archived AND event_state = scheduled
AND registration_enabled AND approved_destination_exists
AND now < effective_start
AND (deadline absent OR now < deadline)
```

An archived published event can remain readable but registration CTA is off. At equality the action closes. An approved registration deadline cannot be later than the effective start under this MVP model. Later on-site/ongoing registration is a separate product decision.

Do not cache final time-based CTA state across a boundary. Event/notice pages evaluate grouping/CTAs on each server request from approved data; an open browser page schedules a boundary refresh/check and closes the action when its deadline/start is reached. Recheck before redirect where a site redirect handler is used. Client timers are UX support, not the source of truth.

Notices use independent response deadline and visibility expiry. After visibility expiry, include in Archive while retaining approved detail; after response deadline, show a passed-deadline badge.

Club freshness uses date-only verification: overdue if more than 90 calendar days have elapsed in Asia/Kolkata. Editorial `updated_at` does not reset verification. Search trims and bounds `q` to 100 characters, escapes wildcard/filter syntax, compares name/locality case-insensitively and uses parameterized API queries/RPCs. Do not concatenate query text into SQL or Supabase filter-expression syntax.

Directory order is locality/name/ID; page size 24, bounded page parameter and reset guidance. Contact links are constructed from validated E.164 fields; WhatsApp removes the leading plus for its normalized destination. HTTPS external URLs are allowlisted by intended purpose, with admin verification for new domains. Reject `javascript:`, `data:` and unexpected redirect destinations. Do not server-fetch arbitrary user-entered URLs.

## 10. Cache and freshness strategy

Public content may use the selected Next.js version's documented cache primitives. Make cache behavior explicit rather than relying on framework defaults.

- Only anonymous public DTOs qualify for shared caching, with a maximum 60-second content TTL and post-commit invalidation.
- Enforce a hard data-age bound: after expiry, await a fresh approved read or return an explicit availability error. A stale-while-revalidate/ISR response that can keep serving older data does not meet the 60-second requirement; use uncached reads for a route if its chosen cache API cannot provide the bound.
- Time-based event/notice grouping/CTAs are request-time computations over approved content, not permanently cached rendered state.
- Protected content, account checks, previews, permission evidence, session-refresh responses and revocable media delivery are no-store. The media resolver uses current database state with no shared object-path cache.
- Publish/unpublish invalidates entity detail, relevant listings, homepage highlights, sitemap/metadata dependencies, and both old/new slug paths if an approved slug change occurs.
- Media withdrawal invalidates gallery and every referencing page; media delivery independently checks current approval so stale HTML cannot fetch it.
- Invoke invalidation only after transaction commit. A DB success and cache failure return “published, refresh pending,” log an actionable event and use TTL fallback; do not retry the publish transaction blindly.

Next.js `revalidatePath` behavior depends on call context; it does not automatically invalidate every unrelated tagged/list query. Implement the dependency map and test cold requests plus already-open browser navigation with the chosen APIs. [T6]

The ≤60-second freshness target is an application behavior to test, not an assumption that calling one revalidation function guarantees it. Document outage behavior separately.

## 11. Content safety, headers, SEO, and quality

### Content rendering

Use a bounded structured rich-text format allowing paragraphs/headings/lists/approved links. Escape text during rendering; reject scripts, arbitrary HTML, event handlers, embedded frames and unsafe URL schemes. Validate at save and publication and use a single safe renderer for public and preview pages.

Treat Server Actions as externally reachable POST operations: verify authentication and authorization inside every action. [T5] Validate origin/CSRF rules using the selected framework's supported features and strict trusted origins. Add explicit controls to custom POST handlers. Do not implement privileged GET mutations.

Test a Content Security Policy tailored to the actual Next.js deployment; do not add broad `unsafe-*` exceptions merely to pass a page load. Add sensible framing, referrer and MIME headers. Protect return URLs and redirects from open-redirect attacks. Do not record credentials, permission documents, raw signed URLs or private rich-text bodies in logs.

### SEO

Generate unique approved titles/descriptions, canonical URLs and share metadata. Sitemap includes published readable detail records, excludes unpublished/drafts/admin and never leaks private revision routes. Archive inclusion depends on retained public usefulness, not merely list visibility. Filtered directory query URLs canonicalize to `/clubs` unless a later intentional indexing policy changes this.

Admin/auth/preview/staging use noindex; staging is access-protected where practical. `robots.txt` is indexing guidance, not an access-control mechanism. Missing/unpublished entities return 404. Structured data contains only true approved organization/event/location facts, no fabricated ratings, recognition or affiliation.

### Accessibility and performance

Implement the PRD NFR targets. WCAG 2.2 AA is the target; an automated score alone is not conformance. [T7] Verify semantic landmarks, headings, labels, focus visibility/return, dialog escape, keyboard menu/filter behavior, zoom/reflow, error association and reduced motion.

Use approved navy/red/off-white design tokens; check actual contrast. Use licensed readable fonts, explicit image dimensions, a non-lazy main hero and lazy below-the-fold thumbnails. Deliver bounded derivative sizes and avoid autoplay/social feeds. Manual viewport and slow-network checks complement Lighthouse.

Optional P1 analytics uses the PRD event names consistently: `club_directory_view`, `club_search_used`, `club_detail_view`, `club_contact_click` with action enum, `event_detail_view`. No exact search queries, contact values, staff identities or free-text messages. No `enquiry_submitted` event until a real form exists and the server accepts it.

## 12. Repository, environment, and developer workflow

| Area | Suggested location |
|---|---|
| Public routes | `src/app/(public)/` |
| Login/MFA/recovery | `src/app/(staff-auth)/` |
| Protected dashboard and preview | `src/app/(staff-protected)/` |
| Auth/media/processing handlers | `src/app/auth/`, `src/app/media/`, necessary `src/app/api/` handlers |
| Anonymous and request-bound clients | `src/lib/supabase/` |
| Public DTO queries and private admin operations | `src/lib/data/public/`, `src/lib/data/admin/` marked server-only |
| Domain validation/rendering/time/link rules | `src/lib/domain/`, `src/lib/validation/` |
| Shared/public/admin UI | `src/components/` |
| Generated database types | `src/types/database.types.ts` |
| SQL migrations and security tests | `supabase/migrations/`, `supabase/tests/` |
| Unit/integration/browser tests | `tests/` |
| Decisions, ownership, recovery and editing guides | `docs/` |

Use one package manager (npm default) and committed lockfile. CI installs from it. Include equivalent lint, typecheck, unit, database/security, browser smoke and production build commands; configure tools before adding scripts. Generated types are regenerated after reviewed migrations.

Do not commit real credentials, private photos, consent evidence, production dumps or real staff/student data. Development seed records are unmistakably samples and stay in local/staging only.

### Environment variables

```dotenv
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SITE_URL=
SUPABASE_SECRET_KEY=
```

`SITE_URL` is the validated environment-specific canonical base URL and is server-side unless a real browser need is established. Only publishable values use `NEXT_PUBLIC_`. `SUPABASE_SECRET_KEY` is required only by the isolated media processor/delivery module; use the supported server-secret credential type for the actual project and never expose or reuse it as a browser/user client. Routine editorial operations use authenticated user sessions. Provisioning/backup credentials live in the appropriate operator/CI secret store, never the public app bundle.

### Environments

| Environment | Backend | Data |
|---|---|---|
| Local | Local Supabase or dedicated development project | Synthetic test content |
| Preview/staging | Separate staging project | Synthetic or approved non-sensitive review content; access protected |
| Production | Association-controlled production project | Approved public records and restricted editorial records |

### Approved Milestone 3 appearance support

> Historical note: the shared appearance selector described below was removed in the 28 November 2026 redesign. The active implementation uses the fixed visual system described in PRD FR-11 and `docs/THEMING.md`; it does not read or write an appearance cookie.

The shared light/dark/system appearance preference is an approved scope addition. Store the explicit preference in a same-site `rdta-theme` cookie so the server can render the matching root theme before hydration. Absence or an invalid value means `system`. CSS media queries resolve System mode and react to operating-system changes without a client bootstrap script. The shared `ThemeProvider` and `ThemeSelector` are the only preference controls; future UI consumes the semantic variables documented in `docs/THEMING.md`. Keep this inside the existing 12 project milestones and apply it to public, authentication and protected staff routes.

No casual preview receives production credentials. Recovery redirect allowlists and Auth URLs match each environment. Choose service region, billing owner and alert recipient explicitly at setup. Check actual provider plan availability, terms, limits, data-location needs and costs rather than claiming production is permanently free.

## 13. Deployment and schema rollout

The release must never start serving code that depends on columns/policies which have not yet been applied.

1. Pull request contains application changes, migrations, grants/policies, generated types and relevant tests.
2. CI runs lint/typecheck/unit/build and database/RLS tests against a fresh local database; stage the compatible migration and application together in staging.
3. Review migration compatibility and approved backup. Use expand/contract: add compatible structures first, avoid dropping fields used by the current app.
4. Apply reviewed **backward-compatible production migrations and policies before** promoting application code that needs them.
5. Promote the tested application build; verify environment values, domain, HTTPS, routes, auth, publication and media.
6. Run production smoke checks with designated approved records and observe errors/freshness.
7. Remove obsolete schema only in a later reviewed migration after rollback dependence is gone.

Application rollback is usually a prior build compatible with the expanded schema. Database rollback is not assumed to be safely reversible: use a forward fix or an approved restore for destructive/data changes. A restore can lose newer writes and needs incident-owner coordination. Record migration and application release IDs together.

For first launch, bootstrap secure schemas/policies and staff accounts before importing private content, then deploy the public application and approved records. Do not defer access controls to a later polish phase.

## 14. Backup, recovery, retention, and monitoring

### Recovery coverage

Supabase database backups contain Storage metadata but not the stored object bytes. A database restore alone does not restore deleted photos. [T4] Back up database and actual media separately, along with a version/hash manifest and the configuration needed to map them.

Proposed P0 operating targets from the PRD: RPO ≤24 hours, RTO ≤1 working day, monthly availability target 99.5%. Confirm the funded recovery method before production; an unmonitored manual export is not a credible daily RPO commitment.

- Daily protected database backup/export or a verified suitable managed backup; document coverage of public/private schemas, grants, Auth dependencies and sensitive evidence.
- Daily protected object backup or monitored incremental copy for required originals/derivatives/evidence; match object paths/versions with database manifest.
- Encrypted access-controlled destination outside the serving project; association owns recovery access. No public Git backup.
- Proposed rolling operational backup retention: 30 days, subject to the approved privacy policy; protect exceptional holds separately only when justified.
- Restore to an isolated environment before launch and at least quarterly; verify records, roles, RLS, media links/bytes and withdrawal restrictions.
- Reapply the current deletion/withdrawal ledger after recovery so removed content does not reappear from an older backup. Reconcile referenced/missing/orphan objects.
- Auth sessions/MFA credentials/provider account recovery follow provider-supported recovery procedures; do not assume a content export recreates these automatically.

### Operations

Monitor public route availability, database errors, auth failures, upload/processing failures, rejected privileged operations, cache invalidation failures, media egress/storage usage, backup age and renewal dates. Alerts have a named maintainer and escalation recipient.

Expected fallbacks: empty activity lists use honest text; unavailable database shows a retry/error state plus association contact if it is available from approved deployment fallback configuration; missing/withdrawn photos use a neutral placeholder; admin operation failure never displays false success.

Keep a minimal audit trail for content decisions, access changes and withdrawals. Proposed retention aligns with PRD FR-10: diagnostics 30 days, audit metadata 12 months, stale draft review at 180 days, permission evidence under separately approved retention. Scheduled cleanup must operate on both rows and objects and must not delete evidence supporting still-public content.

Incident runbook: identify scope → restrict compromised accounts/operations → withdraw incorrect exposed content where necessary → rotate compromised secrets → restore/repair with current removal ledger → verify policies/public routes → record decisions and notify the accountable association owner.

## 15. Testing and acceptance matrix

| Requirement | Implementation/test evidence |
|---|---|
| FR-01 | Approved settings, correct homepage navigation/viewport and no fabricated facts |
| FR-02 | Query normalization, locality filter, stable pagination, public-only fields, inactive detail and 90-day India-date cases |
| FR-03 | Contact normalization, WhatsApp encoded text, verified directions and unsafe-link rejection |
| FR-04 | Timed/all-day storage checks; start/end/deadline equality; unknown end; cancellation/postponement; no stale open CTA |
| FR-05 | Notice permalink, separate deadline/expiry, current/archive boundary |
| FR-06 | Date precision, verified evidence and absence of private recipient data in outputs |
| FR-07 | Byte/pixel/MIME checks, metadata stripping, private-original/draft denial, publication dependency, global withdrawal and ≤60s new-request denial |
| FR-08 | Last public snapshot preserved during draft edit, submit freeze, publish transaction failure, direct-RPC role denial and edit conflict |
| FR-09 | Invitation/provisioning, AAL1 denial/AAL2 success, inactive staff, role change, self-elevation and last-admin concurrency |
| FR-10 | Evidence denial, accurate privacy copy, takedown exercise and restore does not revive withdrawn media |
| NFR-01–10 | Accessibility/responsive/performance report, cache/session isolation, build/SEO/404 checks and combined recovery rehearsal |

### Security tests that block launch

Test via direct Data API, RPC and Storage requests, not only the application UI:

- Anonymous user reads only approved published snapshots and approved derivative files through the checked application route; direct anonymous Storage reads are denied even for published objects.
- Ordinary signed-in non-staff user has no editorial privileges.
- Anonymous/editor users cannot directly write a public snapshot or use publication RPCs.
- Inactive staff with a previously valid token cannot perform protected operations.
- An editor cannot set a role, approve evidence, change official settings or delete/withdraw public media.
- AAL1 staff is restricted to minimal own onboarding/access state; editorial access requires AAL2.
- Guessed draft/original/evidence paths and fabricated media variants cannot be fetched.
- Direct staff attempts to upload derivatives, overwrite originals, forge processing Ready or execute service-only media contracts are denied; unauthorized processing requests do not reach the privileged client.
- RPC injection/table-name manipulation, stale revision versions and malformed payloads are rejected.
- Public snapshot queries, HTML/React payloads, metadata and sitemap reveal no private columns.
- Shared caches never contain staff response bodies or session `Set-Cookie`; two-user tests verify isolation.
- Published image withdrawal blocks both direct derivative access and all first-party rendering uses; no optimizer cache continues serving it.

Database tests assert exact allowed rows/fields and denied mutations, not merely “query returned without error.” Read denial may return an empty result under RLS; mutation denial should show no state change. Use fresh migrations for test setup and fail CI on missing policy coverage.

Browser tests cover J1–J4, login/recovery/MFA, meaningful error/empty states, gallery keyboard behavior and content freshness. Manual QA verifies actual contact destinations, verified association copy, photography approvals, narrow/zoomed layouts and representative browsers. Automated tests do not certify facts or legal consent.

## 16. Optional P1 enquiry form design gate

Do not build or expose the endpoint in P0. Before adding it, decide response owner, approved privacy text, data fields, retention/deletion, notification provider and failure handling.

Proposed design: bounded name/contact/message fields; require one contact route; avoid collecting child-specific details; server validation; durable distributed rate limiting or provider abuse protection rather than process-memory counters; bot verification; idempotent submission key; private insert-only controlled intake and no anonymous SELECT.

If storing plus emailing, store accepted enquiry and notification-outbox state atomically, then retry bounded notification delivery. Report “enquiry received” only after durable acceptance, not because email was attempted. If email-only is selected, confirm accepted delivery behavior and failure response before reporting success. Restrict enquiry reading to explicitly authorized administrators and implement automatic retention cleanup.

Forms, file attachments and analytics require updated PRD acceptance criteria and privacy review, not just a hidden feature flag switched on in production.

## 17. Architecture decisions and trade-offs

| ADR | Decision | Consequence/revisit trigger |
|---|---|---|
| 001 | One full-stack Next.js app | Lower operational complexity; split only for real independent client/service needs |
| 002 | Supabase PostgreSQL/Auth/Storage | Relational content and managed services; deliberate grants/RLS/RPC tests required |
| 003 | Direct contact; no form in P0 | Useful conversion without submission infrastructure; revisit when a response owner exists |
| 004 | Editors draft; admins publish | Simple role model; independent two-person approval is not enforced in MVP |
| 005 | Private revisions plus typed public snapshots | More CMS logic, but safe live editing and private metadata isolation |
| 006 | Private media, trusted server processing and checked no-store delivery | Stronger withdrawal/validation, with additional app bandwidth and a deliberately isolated privileged media secret |
| 007 | Migrations before dependent application release | Compatibility discipline avoids release-time schema failures |
| 008 | No paid map API or AI runtime | Verified external directions and human-approved content meet initial need |
| 009 | Provider-console invitation; no app account-management API | Small operational provisioning step; the media secret must never become a general Auth-admin client |

A managed CMS remains an alternative if chosen **before** development and proven to meet draft/live separation, role rights, private evidence/media, removal and handover requirements. Do not build both approaches. Any substitution updates both documents and their tests.

## 18. Official references and implementation checkpoints

Official documentation consulted on 12 October 2026. These sources support platform behavior; the project-specific workflow, limits, targets and architecture are proposed design decisions. Recheck APIs and provider entitlements at implementation.

| Reference | Source | Implementation checkpoint |
|---|---|---|
| T1 | [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) | Grants, RLS, direct API tests and view behavior |
| T2 | [Supabase Storage bucket fundamentals](https://supabase.com/docs/guides/storage/buckets/fundamentals) | Private downloads and public-bucket retrieval semantics |
| T3 | [Supabase SSR client setup](https://supabase.com/docs/guides/auth/server-side/creating-a-client) | Verified identity, refresh integration and cache safety |
| T4 | [Supabase backups](https://supabase.com/docs/guides/platform/backups) | Confirm selected plan; back up Storage object bytes separately |
| T5 | [Next.js data security](https://nextjs.org/docs/app/guides/data-security) | DTO minimization and authorization inside actions |
| T6 | [Next.js revalidatePath](https://nextjs.org/docs/app/api-reference/functions/revalidatePath) | Choose tested cache APIs and invalidate all dependencies |
| T7 | [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/) | Manual and automated accessibility review |
| T8 | [Supabase database functions](https://supabase.com/docs/guides/database/functions) | Restricted function privileges and safe search path |
| T9 | [Supabase MFA](https://supabase.com/docs/guides/auth/auth-mfa) | Enrollment/challenge and AAL checks in actual deployed auth flow |
| T10 | [Web Vitals](https://web.dev/articles/vitals) | Field metric definitions; PRD thresholds |
| T11 | [Next.js Proxy](https://nextjs.org/docs/app/api-reference/file-conventions/proxy) | Next.js 16 session refresh integration; Proxy is not the authorization boundary |
| T12 | [Supabase Auth Admin MFA delete factor](https://supabase.com/docs/reference/javascript/auth-admin-deletefactor) | Operator-assisted lost-device response and active-session revocation |

**Technical completion:** reviewed migrations and grants, safe drafts/publication/media delivery, tested public/admin journeys, compatible production rollout, combined database/object recovery, and documented association ownership. A chosen stack alone does not satisfy this definition.

## 19. Approved scope addition: application appearance

Milestone 3 adds a reusable Light, Dark and System preference across every current and future route. This does not change the public content model, add another product phase, or alter the 12-milestone delivery plan. The preference defaults to System, persists explicit choices in a same-site cookie, follows OS changes while System is selected, and is server-rendered to avoid hydration mismatch/flash. Semantic CSS tokens cover surfaces, text, borders, inputs, controls, focus and feedback states in both palettes. Theme controls must be keyboard accessible and honor reduced motion. No logos or photographs are inverted.
