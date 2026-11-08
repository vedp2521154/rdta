# Product Requirements Document

## Ranchi District Taekwondo Association Website

| Document control | Value |
|---|---|
| Version | 1.2 — approved appearance modes added |
| Revised | 12 October 2026 |
| Status | Implementation baseline; association facts and launch decisions still require confirmation |
| Companion | [Technical Architecture](TECH_ARCHITECTURE_Ranchi_District_Taekwondo_Association.md) |
| Working identity | Ranchi District Taekwondo Association (RDTA); confirm the exact official name before publication |
| Product | Public information website, club directory, and protected publishing dashboard |
| Language baseline | English; Hindi is a later release unless approved as a launch requirement |
| Timezone | Asia/Kolkata |

This document defines product behavior. The companion architecture defines implementation and enforcement. Requirement IDs below are shared across both documents. Proposed defaults are design decisions, not facts about the association. Stakeholders may change them through a recorded scope decision before implementation.

## 1. Review findings and corrections

The original documents had a sound public-information focus. This revision resolves the following gaps without expanding the product into a student or tournament platform.

| Finding in version 1.0 | Resolution in version 1.1 |
|---|---|
| Admin dashboard, form, coaches, and programs had inconsistent or conditional MVP priorities | One release matrix: admin is required; direct contact is the baseline; forms, standalone coaches/program pages, and PDF uploads are later |
| Editor publishing rights and an approver role were left open | Two application roles; editors draft and submit, administrators publish and manage access |
| Editing an already published row could expose unapproved changes | Keep the last approved public version while a private revision is edited |
| Publication, club activity, and event cancellation shared one status field | Separate publication state from real-world club/event state |
| Public entities included private verification/ownership fields | Keep evidence, consent records, staff identities, and internal notes separate from public content |
| Draft-media confidentiality and removal were not guaranteed | Private originals and draft variants; public delivery checks publication status; define withdrawal behavior |
| Event deadline, all-day, past/cancelled, and stale club behavior were incomplete | Explicit time boundaries, registration rules, and a club verification policy |
| Freshness, restore, and launch acceptance were mostly qualitative | Add measurable product checks, operating targets, and requirement-to-test mapping |
| Technical rollout applied migrations after deploying dependent code | Architecture now requires compatible migrations before dependent application releases |

## 2. Product purpose

Give parents, students, athletes, and the public one reliable place to understand the association, find a suitable Ranchi training club, contact the correct person, and follow verified events and results.

The principal problem is fragmented or stale information, not the absence of a full sports-management system. Club accuracy, useful contact actions, approved activities, and a maintainable publishing process therefore take priority.

### Goals

1. Help a visitor find and contact a relevant club in a few minutes on a phone.
2. Establish trust through accurate identity, approved photos, and verifiable activity records.
3. Let named association staff maintain content without changing code.
4. Keep unpublished work and private records inaccessible to visitors.
5. Keep recurring cost and operational responsibilities understandable to a small association.

### Non-goals

No student/parent/coach accounts, fees or payments, attendance, certificates, belt verification, class bookings, tournament brackets, live scoring, rankings, public comments, open club self-registration, AI chatbot, or athlete database in this release. A link to an approved external event registration process is informational; it is not an integrated registration feature.

No invented claims of government recognition, exclusive district authority, affiliation, medal totals, testimonials, or guaranteed training outcomes.

## 3. Release scope

**P0:** required for the first production release. **P1:** possible subsequent release after a named owner and scope decision. **P2:** future discovery only.

| Capability | Priority | Release boundary |
|---|---|---|
| Home, About, Contact, Privacy | P0 | Approved identity and official contact; concise content is acceptable |
| Club directory and details | P0 | Search by name/locality, locality filter, verified contact and location |
| Events and event details | P0 | Upcoming/past/cancelled behavior and external registration instructions |
| Notices and notice details | P0 | HTML notices with deadlines and archive behavior |
| Achievements/results | P0 | Verified association, team, or approved individual results |
| Curated photo gallery | P0 | Approved images, categories, accessible viewer, withdrawal workflow |
| Protected admin | P0 | Invitations, drafts, preview, review, publishing, media, audit and site settings |
| Responsive UI, accessibility, SEO, security, backup/handover | P0 | Launch gates, not optional polish |
| Social links | P0 support | Show only accounts actually supplied and approved |
| Analytics | P1 | Disabled by default; manual content/QA checks still operate |
| Stored enquiry form | P1 | Requires response owner, retention policy, abuse controls and delivery design |
| Standalone coaches/leadership directory | P1 | Approved leadership can appear on About; approved coach text can appear on club details in P0 |
| Standalone training/program pages | P1 | Publish only actual programs; joining guidance can appear on clubs/About in P0 |
| Uploaded PDF notices/results | P1 | Adds document scanning, privacy review, accessible alternatives and delivery controls |
| Hindi or bilingual content | P1 | Requires maintained approved translations, not automatic official statements |
| Interactive map, event registration, athlete profiles, notifications | P2 | Reassess need, data obligations and operating capacity |

All P0 content types must be maintainable even when no records are ready. Empty events/notices/gallery/results pages use honest empty states; omit empty homepage sections. The club directory needs at least one verified active club to satisfy the core launch journey. Do not manufacture content to populate pages.

## 4. Users, roles, and accountability

| User/role | Purpose | Permissions |
|---|---|---|
| Visitor, parent, prospective student, athlete | Discover clubs and public activities | Read approved public content; use external contact links |
| Editor | Maintain accurate content | Read editorial drafts; create/edit drafts; submit for review; preview; upload private images |
| Administrator | Association publishing authority | Editor functions plus publish, reject, unpublish, archive, approve media, change official settings, and manage staff access |
| Association content owner | Accountable for facts and permissions | Business responsibility; uses an administrator account if publishing |
| Technical maintainer | Operate application and recovery | Infrastructure responsibility; no automatic public publishing authority |

Editors have association-wide drafting access in MVP. There is no per-club account or scoped coach permission system. An individual coach supplies corrections to the association rather than editing directly. A later scoped role requires a separate design.

Use individual accounts. Require multi-factor authentication for staff access. At least one content owner and one recovery contact must be named; the same person may hold multiple responsibilities in a small association. Avoid removing or disabling the last active administrator without a replacement/recovery procedure.

An administrator may draft and approve their own content in MVP. This is recorded, not presented as independent review. A formal second-person approval rule is a later workflow change.

## 5. Main journeys

### J1 — Find and contact a club

Home → Find a Club → search/locality filter → club detail → call, WhatsApp, email, or directions. Visitors do not log in. Missing schedules show “Contact the club to confirm.” Official association contact remains a fallback.

### J2 — Find an event or notice

Events/Notices → detail → read local dates, venue, eligibility and deadline → use an approved external registration/contact link. Cancelled and closed opportunities are clearly labelled.

### J3 — Publish or correct content

Editor signs in → saves a private draft → previews → submits → administrator verifies sources/permissions → publishes. A new revision of live content does not replace the approved public version until publishing succeeds.

### J4 — Withdraw a photo or incorrect record

Request arrives at the privacy/correction contact → administrator identifies record and usage → withdraws or corrects → confirms public delivery has stopped → records action. A withdrawn photo cannot stay visible through another club/event/gallery reference.

## 6. Routes and navigation

| Route | P0 behavior |
|---|---|
| `/` | Identity, primary club-finding action, relevant approved highlights |
| `/about` | Mission, history if verified, geographic scope, approved leadership/affiliation wording |
| `/clubs` | Searchable/filterable active club directory |
| `/clubs/[slug]` | Club location, verified contact, joining instructions and approved media |
| `/events` | Upcoming, past, and cancelled/postponed tabs/filters |
| `/events/[slug]` | Event information and current registration state |
| `/notices` | Current notices with archive access |
| `/notices/[slug]` | Shareable full notice and deadline state |
| `/achievements` | Approved results with visible event/date/category |
| `/gallery` | Approved photo categories and accessible viewing |
| `/contact` | Association contact, club-discovery link, privacy/correction route |
| `/privacy` | Actual data practices and publication/removal contact |
| `/admin/login` | Sign-in; accessible outside protected dashboard layout |
| `/admin` and dashboard subroutes | Protected editorial operations |
| Unknown/unpublished slug | Helpful real HTTP 404 |

No literal `/404` page is required. Use the framework's not-found behavior. Excluded P1 routes such as `/training` and `/coaches` are not linked or stubbed in production.

Desktop navigation: Home, About, Find a Club, Events & Notices, Achievements, Gallery, Contact. Events & Notices may group two links. Keep Find a Club prominent; mobile navigation must be keyboard accessible and not overwhelm the screen.

## 7. Functional requirements

### FR-01 — Identity, homepage, and trust

- Confirm association name, logo, domain and authorized wording before launch.
- Show name and Ranchi context immediately. Keep Find a Club visible at 360 × 800 CSS pixels with the header/hero in the initial viewport.
- Use a real approved image if available; otherwise use a restrained visual treatment without claiming stock or generated imagery shows actual members.
- Recommended order: hero; club preview; introduction; approved results; upcoming activity/current notices; approved photo highlights; contact; footer.
- Show no invented counters, testimonials, achievements or guessed social handles.
- Official identity/contact/affiliation changes require administrator approval just like other publication.

**Acceptance:** A new visitor identifies the organization and reaches a club detail in at most two link activations from Home through the directory, without login.

### FR-02 — Club discovery and details

Required for publication: name, stable slug, standardized locality, approved training location/address, at least one approved public contact method, operational state, verification date, and private fact-owner record. A map link is optional if the address is sufficient; show Directions only after the destination is verified.

Optional: WhatsApp, published email, schedule, confirmed eligibility, approved coach text, description, image and joining instructions. Missing optional data is omitted or explicitly marked to confirm. A coach's personal number needs approval before it becomes a club contact.

- Name/locality search is case-insensitive, trims surrounding whitespace and handles no matches.
- Maintain locality labels centrally so spelling variants do not create duplicate filter choices.
- Locality filter combines with search; filters persist in the URL and work through a server-rendered form.
- Default order: locality then club name, with stable ID as a tie-breaker. No paid/featured ranking in MVP.
- Only published, operationally active clubs appear in the directory.
- Use pagination at 24 results per page; do not download every record to the browser.
- A published inactive club may retain its detail URL with “Training currently inactive” and association contact, but no joining/contact CTA suggesting active enrollment. Admin may instead unpublish it.
- Display “Details verified on [date]”; do not relabel an editorial update as factual verification.
- A club becomes overdue for review after 90 calendar days from verification in India time. Show a confirmation reminder on detail and in admin; do not silently remove it solely because time passed.
- If a contact/location is known to be wrong, an admin corrects or withdraws the record promptly rather than relying on the overdue badge.

**Acceptance:** Search, filter, pagination, inactivity and overdue-date cases produce the specified results; every published active club has a usable approved contact and location.

### FR-03 — Direct contact and external links

- Distinguish association and individual club contacts clearly.
- Normalize phone numbers to international form; construct `tel:` and WhatsApp URLs from approved structured numbers, not arbitrary editor HTML.
- WhatsApp prefill contains only general enquiry text and club name; the visitor sends it themselves.
- Do not report a call/WhatsApp click as a message sent, registration completed, or enquiry received.
- Verify directions against the actual training venue; do not substitute a residential address without approval.
- Prefer approved HTTPS destinations for maps, social and external event registration. Reject unsafe schemes and misleading link labels.
- No public enquiry form exists in P0; contact remains usable without analytics or a third-party embed.

**Acceptance:** Actual link destinations match the approved contact list; absent optional channels do not render dead buttons.

### FR-04 — Events and registration instructions

Required fields: title, slug, summary/body, event type, date mode, India-time date/time, venue or clear location instructions, operational state and public contact. Optional: eligibility, approved image, external registration URL/instructions and registration deadline.

Publication state is independent of operational state (`scheduled`, `postponed`, `cancelled`, `completed`). Date groups are derived from time; “past” is not a publishing status.

- Timed event: store start/end instants; end must be later than start. If end is unknown, at start time stop displaying it as an upcoming opportunity and label that it has started/end time is unconfirmed.
- All-day event: store local start date and inclusive end date; never treat local midnight as UTC midnight. Its effective end is the next local midnight after the final date.
- Upcoming: published, scheduled, start strictly in the future, ascending by start.
- Ongoing: published, scheduled, started and explicit effective end still in the future.
- Past: published and scheduled with effective end passed, or explicitly completed; newest first. Cancelled/postponed records remain in their distinct group.
- Cancelled: visible in a distinct group/detail with cancellation notice and reason if approved. Retain its shared URL; remove registration CTA.
- Archive means remove from normal listings, not cancellation. Published historical events should remain available unless archived or withdrawn.
- Registration is open only when the editor/admin has explicitly enabled it, an approved destination exists, the deadline has not been reached, the event has not started and it is not cancelled/completed.
- At the exact deadline or start instant, registration CTA closes. Missing deadline does not mean automatic open registration; an enabled instruction may remain until start.
- Postponement uses its own operational state, closes registration and removes the event from Upcoming. If no new date is confirmed, show “Postponed; new date to be confirmed” and label the retained original date as the previous schedule. Once a revised date is approved, return to Scheduled with a visible change note; do not label postponement as cancellation.

**Acceptance:** Test midnight boundaries, all-day events, unknown end, deadline equality, cancelled, postponed and empty states using Asia/Kolkata.

### FR-05 — Notices

- Publish title, slug, full readable body, issue date, category and optional response deadline/visibility expiry.
- Keep response deadline distinct from visibility expiry. A passed response deadline shows “Deadline passed”; it does not erase the notice.
- At a specified visibility expiry, remove from Current and show in Archive while keeping the published detail URL readable.
- Without an expiry, remain Current until an admin changes expiry/archive/publication state; the dashboard flags old notices for review.
- P0 uses accessible HTML. External official document links may be included after verification; accepting PDF uploads is P1.

**Acceptance:** A shared notice URL opens its complete approved content; deadline/expiry badges cannot suggest a closed action is still open.

### FR-06 — Achievements and results

- Separate subject type: association, team, individual.
- Require verified competition name, date or explicitly marked year-only precision, category/result and approved public subject name where applicable.
- Keep evidence/source notes and approval records private. Do not expose full consent forms or result evidence containing unrelated personal details.
- Do not invent recipient names, affiliations, medal counts, ranks or competition participation.
- For minors, publish only the display name/image approved through the association's process; no birth dates, home addresses, school/class details or personal contact information.
- Corrections go through revisions; administrators can withdraw immediately.

**Acceptance:** Every public result has an internal verification record and permitted public fields; year-only results do not display an invented day/month.

### FR-07 — Gallery and photo lifecycle

- P0 accepts JPEG, PNG and WebP images, maximum 6 MiB and 12 megapixels before processing. Accept one upload per operation; no video or arbitrary file uploads.
- Decode actual bytes; reject corrupt/unsupported content. Strip metadata including GPS; generate bounded responsive variants before approval.
- Required metadata: category, caption when useful, image date if known, alt text or explicit decorative flag, source/rights record, and required publication permission confirmation.
- Originals, drafts, permission documents and private preview links are not public gallery resources.
- Administrator approves each photo for public use; upload completion alone never publishes it.
- A content record can reference only an approved, deliverable media asset. Editing photo metadata needs approval before public replacement.
- Withdrawal affects all uses of that asset, including homepage, club/event covers and gallery. Replace image areas gracefully.
- Provide keyboard viewer controls, Escape close, focus return and captions; use pagination at 24 images with no mandatory lightbox for basic access.
- Newly requested withdrawn media must stop being delivered by the site within 60 seconds under normal service operation. Copies already downloaded or cached by outside services cannot be recalled; the privacy page explains this plainly.

**Acceptance:** An anonymous person with a guessed draft URL cannot fetch it; an approved asset displays; withdrawal blocks new delivery and removes all site references within the target.

### FR-08 — Drafts, review, publishing, and history

- Editor prepares a private revision and submits it; administrator publishes or rejects with a reason.
- Separate the public approved snapshot from the editable draft. A live page remains unchanged during editing/review.
- Submitted revisions are frozen; revising them returns them to Draft and invalidates previous review.
- Admin preview is authenticated and excluded from indexing. No publicly shareable draft-preview URLs in P0.
- Publishing validates public fields, dates, links, media approval and required evidence/permissions.
- Save the public snapshot, revision decision and audit event atomically. Failed validation publishes nothing.
- Unpublish removes public access. Archive hides ordinary listings while allowing the historical detail if still published. These are distinct actions.
- Restore an old revision by creating a new draft for review, not by silently reverting public content.
- Detect conflicting edits; show a clear reload/compare prompt instead of overwriting another staff member's work.
- Normal approved content changes should become visible within 60 seconds; privacy withdrawal uses the same maximum target with a delivery check.

**Acceptance:** Editor cannot publish via modified requests; rejected/unsaved changes never appear publicly; concurrent edits produce a conflict; public cache cannot reveal a draft.

### FR-09 — Staff access and official settings

- Invitation-only accounts; no public signup and no shared passwords.
- Require MFA for protected editorial access. Provide sign-in, challenge, recovery and sign-out states.
- Staff role/activity is checked for each protected operation, not only at login.
- Deactivation prevents the next protected operation even if an old session token remains.
- Editors cannot grant roles, publish, change official settings, read private consent evidence, or hard-delete records/media.
- The first administrator uses an audited provider invitation and bootstrap. Later staff invitations are available only to AAL2 administrators through the protected staff screen and require a dedicated server-side Auth Admin key.
- Administrators can manage activation/roles through protected operations; last-administrator protection and a recovery runbook are required.
- Official settings include approved name, public contact, social links, About text, privacy text/version and branding references; changes use the same preview/approval mechanism.

**Acceptance:** Anonymous, unprovisioned, inactive and wrong-role users fail protected checks; admin login does not redirect back to itself in a loop.

### FR-10 — Privacy, factual governance, and removal

- Publish an accurate privacy page even with forms/analytics disabled: hosting logs, admin authentication, external links, and public photo/name use still need explanation.
- Identify a reachable correction/privacy contact and record incoming removal requests outside the public website.
- Collect no student profiles or unnecessary children's information. Use a parent/guardian-directed route for joining enquiries where relevant.
- Keep evidence of permission, verification and private content owners accessible only to administrators; an editor sees approval state but not unnecessary evidence details.
- Treat child-media permissions and legal requirements as a launch decision to confirm against the applicable Indian framework at launch. This specification does not assert legal compliance or decide the validity of consent.
- Proposed operating policy: acknowledge requests within two working days; remove clearly unauthorized/high-risk public content immediately when an administrator receives the report; resolve ordinary corrections within five working days. These are service targets, not legal deadlines.
- Proposed retention: diagnostic logs 30 days; rejected/dormant drafts review after 180 days; audit metadata 12 months; permission evidence while content remains public and for a separately approved period afterward. Do not retain sensitive full record bodies in audit logs. Confirm these periods before launch and include backup expiry in the policy.

**Acceptance:** Private evidence is absent from public HTML, APIs, metadata, images and analytics; an administrator can perform a documented correction/withdrawal.

### FR-11 — Application appearance preference

- Public and staff screens offer Light, Dark and System appearance choices through an accessible, keyboard-operable selector.
- The default is System until a visitor or staff member saves an explicit preference. System follows the operating-system color preference; Light and Dark remain fixed.
- Explicit choices persist across reloads and navigation without a first-paint theme flash or hydration mismatch.
- Shared semantic color tokens cover page/surface, text, borders, fields, controls, focus, and status messages. Do not invert photographs or logos.
- Both appearances retain the provisional navy/red/gold identity, readable contrast, visible focus and reduced-motion behavior.

**Acceptance:** Theme choice is keyboard operable, persists, follows OS changes in System mode, and has no hydration error or horizontal overflow on public and staff screens at representative mobile and desktop sizes.

## 8. Non-functional requirements

The following are proposed engineering targets, to be approved before the launch test run. They are not provider guarantees.

| ID | Requirement | Test/target |
|---|---|---|
| NFR-01 | Accessible public and admin flows | Target WCAG 2.2 AA; automated audit plus manual keyboard, focus, labels, zoom/reflow and error checks [R1] |
| NFR-02 | Mobile usability | 360, 390/430, 768 and 1280 CSS-pixel widths; 320px reflow; 200% zoom; no blocking horizontal overflow |
| NFR-03 | Performance | Median of three Lighthouse mobile runs on Home, Clubs and Club Detail: Performance ≥85; document device/network/test build |
| NFR-04 | Field responsiveness | When sufficient field data exists, p75 LCP ≤2.5s, INP ≤200ms, CLS ≤0.1 [R2] |
| NFR-05 | Payload budget | First-route compressed JS target ≤200 KiB; mobile hero ≤250 KiB; avoid preloading full gallery/original images |
| NFR-06 | Content freshness | Successful publish/withdrawal visible within 60s during normal operation; time-sensitive deadline checks evaluated from current time |
| NFR-07 | Availability/recovery | Proposed 99.5% monthly availability target; recovery point ≤24h and recovery time ≤1 working day for core content/media; confirm budget before committing |
| NFR-08 | Security | No public drafts/private evidence, no role bypass, no arbitrary uploads, no secrets in bundles; mandatory allow/deny tests |
| NFR-09 | SEO | Server-rendered public records, accurate titles/canonicals, published-only sitemap; admin/preview/staging noindex; correct 404 behavior |
| NFR-10 | Maintainability | Migrations, lockfile, setup/recovery docs and one trained association administrator; no manual production-only schema dependence |

Use navy `#101B2C`, red `#C82935`, off-white `#F5F4F0` and restrained gold `#D8AB56` only as provisional branding. Verify contrast rather than assuming the palette is accessible. Use one display and one readable body font with proper licensing. Favor real photography, clear headings, generous spacing and reduced-motion support; avoid autoplay, obstructive sticky controls and heavy social feeds.

Rich content uses a constrained formatting editor: paragraphs, headings, lists and approved links. Arbitrary HTML/scripts/iframes are outside P0. These limits keep both editing and accessibility manageable.

## 9. Product measures

| Measure | Definition | Collection |
|---|---|---|
| Club completeness | Share of published active clubs meeting mandatory field and approval rules | Admin/content audit; launch target 100% |
| Verification freshness | Share of active clubs verified within 90 calendar days | Admin audit; review monthly |
| Discovery task success | Can an unfamiliar person find a suitable club and its contact? | At least one association reviewer and one parent/prospective-user reviewer; both complete without blocking help |
| Publish usability | Can authorized staff update a club and publish a notice? | One trained administrator passes staging task without developer intervention |
| Discovery/contact intent | Directory/detail visits and outbound action clicks | Optional analytics; current opt-in implementation records public page views only and strips query strings/fragments |
| Reliability | Availability, runtime failures and recovery test result | Technical operations logs and monitoring |

Clicks measure intent, not successful conversations or attendance. Baseline traffic after launch before setting growth targets. Do not send exact search queries, names, phone numbers, messages, staff IDs or private media paths to analytics.

## 10. Content ownership and minimum inventory

Before launch collect:

- Official name, approved logo, association description and geographic scope.
- At least one verified active club; continue collecting the full approved club list.
- For each club: normalized locality, approved public venue/address, contact method, verification date and private fact owner. Schedule/eligibility may be unconfirmed and shown honestly.
- At least one association contact and privacy/correction recipient.
- Approved photos/results/events if those sections contain records; empty states otherwise.
- Evidence for every displayed affiliation, credential or result and required permission for identifiable people.
- Named account/billing owner, administrator, maintainer and recovery contact.
- Approved retention/publication policy and operating budget.

Review club information at least every 90 calendar days and immediately on reported change. Review upcoming events weekly and whenever organizers change details. Evaluate notice expiry from dates, with a weekly content-owner review. Do not require a developer or cron job merely to make a deadline become closed.

## 11. Delivery plan and dependencies

| Milestone | Deliverable | Exit gate |
|---|---|---|
| M0 — Confirm identity/content | Decisions, approved source list, contacts, permissions, budget and owners | Required publication facts available; unknowns recorded |
| M1 — Secure foundation | Repository, environments, data model, grants/RLS, invitations, MFA and role provisioning | Security tests pass before importing real private material |
| M2 — Public discovery | Home/About/Contact/Privacy, directory/detail, verified contact links and empty/error states | J1 works on mobile with approved content |
| M3 — Editorial/activity | Revision publishing, events/notices/results/gallery, media lifecycle and audit | J2–J4 work; editor cannot alter live content or publish |
| M4 — Launch/handover | SEO, accessibility/performance QA, compatible deployment, backup/restore exercise and training | All P0 acceptance checks pass and association signs off facts |
| M5 — Evidence-led enhancements | Selected P1 feature only | Separate scoped decision and operational owner |

Do not promise delivery dates before content readiness, staffing and review cycles are known. Frontend layout can proceed with clearly marked local-only samples; no sample facts reach production.

## 12. Acceptance and traceability

| Requirement | Minimum launch evidence |
|---|---|
| FR-01 | Approved identity checklist; Home viewport/task test |
| FR-02 | Search/filter/pagination/inactive/90-day tests; approved club field audit |
| FR-03 | Manual approved phone, WhatsApp and venue-link verification |
| FR-04 | Date-mode, deadline-equality, ongoing/past/cancelled/postponed tests |
| FR-05 | Notice detail, response-deadline and visibility-expiry tests |
| FR-06 | Result evidence and public-data minimization audit |
| FR-07 | Decode/size rejection, anonymous draft denial, metadata stripping and withdrawal tests |
| FR-08 | Draft/live separation, submission freeze, admin-only publish, atomicity and conflict tests |
| FR-09 | MFA, account provisioning, deactivation, role change and last-admin tests |
| FR-10 | Private-evidence denial, approved privacy policy and takedown exercise |
| NFR-01–10 | Recorded quality, security, freshness, SEO, build and recovery results |

### Launch checklist

- [ ] Every P0 flow passes; no unresolved defect blocks contact, safe publishing or private-data protection.
- [ ] Content owner approves identity, clubs, events/results and photo permissions.
- [ ] No placeholders, false statistics, guessed handles or incorrect destinations remain.
- [ ] Staff access uses individual invitations and MFA; role/Storage/Data API denial tests pass.
- [ ] Drafts, private evidence and originals are inaccessible by direct requests.
- [ ] Public content changes and withdrawals meet the freshness target.
- [ ] Narrow-screen, keyboard, screen-reader smoke, zoom/reflow and browser checks pass.
- [ ] HTTPS/canonical domain, sitemap, metadata, noindex protections and proper 404s are checked.
- [ ] Separate production data and preview/local environments are configured.
- [ ] Backup covers both database and actual media bytes; isolated restore has been exercised.
- [ ] Administrator can update a club and publish a notice without developer help.
- [ ] Association-controlled accounts, renewals, budget, monitoring and handover are documented.

## 13. Risks and trade-offs

| Risk | Response |
|---|---|
| Inaccurate or stale clubs | Mandatory verification date, 90-day reminders, private owner, correction contact |
| Unauthorized claims/photos | Private evidence, admin publishing, immediate withdrawal, consent-policy launch gate |
| Too much custom admin work | Limit content types and two roles; no user-facing member workflows; re-evaluate CMS only before implementation |
| Editors accidentally modify live content | Separate private revisions and approved public snapshots |
| Public media copied externally | Stop future site delivery; explain inability to recall outside copies |
| Provider outage or plan limits | Approved budget, usage alerts, fallback association contact and tested recovery |
| No one maintains content | Named content owner and admin training are launch requirements |
| Scope growth | P1/P2 require an explicit change decision, owner and new acceptance tests |

## 14. Decisions still requiring association confirmation

| Decision | Default for implementation | Blocker |
|---|---|---|
| Exact official name/logo/affiliations | Working RDTA label only in development | Public launch |
| Clubs and contact destinations | Only verified supplied data | Core public journey |
| Photo/result evidence and child-publication policy | Keep unapproved material private | Publication of affected records |
| Administrator/content/recovery owners | Individual accounts with MFA | Protected operations and launch |
| Launch language | English | Change before layout/content freeze if Hindi is required |
| Enquiry form | Off; direct contact only | No P0 blocker |
| Analytics | Off | No P0 blocker |
| Operating budget and recovery targets | Minimal managed stack; targets in §8 pending budget confirmation | Production procurement/launch |
| Retention periods and legal/privacy review | Proposed periods in FR-10; confirm applicability at launch | Real private evidence and production launch |
| Full training/coach/PDF capabilities | P1 | No P0 blocker |

These questions do not justify inventing facts or silently adding features. Record answers in the project decision log and update both specifications when a scope decision changes.

## 15. Reference standards

Technical standards consulted on 12 October 2026; recheck at implementation. Product targets above are design choices and not a certification claim.

- **[R1]** [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/) — accessibility standard.
- **[R2]** [Google web.dev Web Vitals](https://web.dev/articles/vitals) — field performance definitions.
- Security, authentication, delivery, and recovery references are listed in the companion architecture.

**Definition of done:** the verified public discovery journey works, association staff can safely maintain approved content, private data remains protected, and the association has accepted content and operational ownership with documented recovery.
