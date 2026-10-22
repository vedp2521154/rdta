# Implemented website UI review — 15 October 2026

The available public and signed-out authentication states were reviewed and corrected in the existing Next.js application. This is a completed review of those available states, **not acceptance of inaccessible database-backed or authenticated screens**. No database, authorization, publication, or later-milestone feature was added. The association logo and selected Taekwondo gear image are retained.

## Reported defects

### Oversized “02”

`HomePage` rendered an `aria-hidden` decorative `home-about-band__index` span. At 1440px its computed font size was 304px, its position was absolute, and its bottom offset was −76.8px. The parent clipped it with `overflow: hidden` and imposed a 336px minimum height plus large padding. At a narrow scroll position this left the clipped number competing with the useful content.

The numeral and its rules were removed. The About band now follows normal document flow, has no fixed/minimum height, and uses bounded shared gutters and section spacing. Its approved mission is body copy rather than an arbitrarily long display heading. The computed minimum height is now 0px. The measured desktop section height changed from about 468px to 388px. No global overflow suppression or negative-margin repair was added; the old homepage-wide `overflow: clip` was removed.

![About band before and after](ui-review/about-comparison.jpg)

### Header navigation

The old active link used an inset bottom shadow on a rounded rectangle, producing the curved underline. The persistent club CTA had a different height, padding, background, and a second white active underline. JavaScript reset the mobile menu at 1041px while CSS collapsed the header at 1100px. Activity details also failed to mark their Events/Notices section as active.

Links and disclosure controls share 44px interactive heights, typography, padding, radius, and hover surfaces. Following the navigation update requested after this review, the red fill identifies the current section: Home at `/`, then the corresponding tab after navigation. Find a club has no permanent red treatment. `aria-current="page"` is used only for an exact page link; parent sections use a separate visual state. Home matches only `/`, and section matching respects the slash boundary. The dropdown summary is a disclosure, not a falsely current page. The comparison screenshot below records the earlier gold-border treatment.

CSS and JavaScript now share a tested 1280px desktop boundary. Small phones use an explicit identity row and a Menu/theme row. The header remains in normal flow; dropdowns layer above the hero and are not clipped. No sticky offset is required.

The review also reproduced competing Escape handlers. One handler now closes the submenu first and restores focus to its summary; a subsequent Escape closes the mobile menu and restores focus to Menu. Outside pointer interaction and focus leaving the submenu close the disclosure. Navigating closes the mobile menu and focuses the main region.

![Header before and after](ui-review/navigation-comparison.jpg)

## Other corrections

- Added separate readable text-link and destructive-button tokens. In dark mode, red button backgrounds are no longer reused as low-contrast link text or paired with pale destructive backgrounds. Existing contrast tests now cover the new link/hover/danger combinations.
- Removed the empty contact-details grid column on the homepage when settings are unavailable. Contact cards, directories, and activity lists use a deliberate wider content container; prose pages retain a reading width. Nested sections no longer acquire a second set of page gutters.
- Reduced hero type and spacing on phones, and removed the tablet layout that left copy in half a row after the photograph moved below it. The main club action ends at approximately y=500/443/447 at 320/360/390px in an 800px viewport. The image remains recognizable on the right, below mobile copy, with separate theme overlays and a background-color fallback.
- Normalized wrapping, minimum control widths, checkbox alignment, fieldsets, touch targets, pagination, and error-heading sizes. Public service messages no longer expose database implementation details. Club detail retry actions wrap with a proper action group.
- Corrected admin responsive rules whose later desktop declarations had overridden them: locality forms, dashboard metrics, and settings preview rows. A source-picker field no longer retains a vertical 18rem flex basis after changing to a column layout. These private screens received source corrections and compilation checks only.
- Staff headers now have room for identity, utilities, and a wrapping navigation row. A reusable staff navigation component supplies exact page labels and ancestor section states. Auth panels have a restrained width, and the staff footer follows the page height.
- Corrected duplicate social-link error IDs in the settings editor, associated errors with their controls, and focused an actual field after social validation failure. New-tab club contact links announce their destination behavior.
- Added route-scoped public/staff not-found content so record errors can use their existing shell. The root not-found shell reads the same approved settings source as other public pages.
- Made event status labels easier to scan and exposed the already implemented notice response deadline on listing cards. Empty activity lists provide a club-directory next step. No activity or club records were fabricated.
- During reload testing, a native theme selection could be made before hydration attached its handler and then be lost. The selector is now disabled until its client handler is ready; the server-rendered palette is unchanged. Immediate Light/Dark/System selections followed by reload were retested successfully.
- Added spacing between adjacent Privacy status cards found in the screenshot review.

## Source files changed

| Area | Files |
|---|---|
| Public/staff navigation | `src/components/layout/site-header.tsx`, `admin-header.tsx`, new `admin-navigation.tsx`; new `src/lib/navigation.ts` |
| Shared layout/theme | `src/app/globals.css`, `src/components/theme/theme-selector.tsx`, `src/components/auth/auth-page.tsx`, `src/components/layout/site-footer.tsx` |
| Public rendering | `src/components/public/public-page.tsx`, `club-directory.tsx`, `activities.tsx`; new `not-found-content.tsx` |
| Public routes | `src/app/(public)/page.tsx`, `contact/page.tsx`, `events/page.tsx`, `notices/page.tsx`, `clubs/[slug]/page.tsx`; new `(public)/not-found.tsx`; updated root `src/app/not-found.tsx` |
| Staff presentation | `src/components/admin/site-settings-form.tsx`, `src/app/(staff-auth)/admin/recovery/page.tsx`; new `src/app/(staff-protected)/admin/not-found.tsx` |
| Regression checks | New `tests/unit/navigation.test.mts`; expanded `tests/unit/auth-and-theme.test.mts` |
| Documentation/evidence | `README.md`, `docs/THEMING.md`, `docs/MILESTONES.md`, this report, and `docs/ui-review/` screenshots/check records |

## Route inventory and access actually reviewed

All rows in the following table were opened in the browser in Light and Dark at 320, 360, 390, 768, 1024, and 1440 CSS pixels. Heights were 800px below 768px and 1000px otherwise. The 1280px navigation boundary was checked separately. The machine has only `.env.example`; no Supabase client configuration or authenticated test account is available.

| Route | Available state inspected |
|---|---|
| `/` | Hero, unavailable club state, About band, contact fallback, header/footer |
| `/about` | Profile unavailable and training/contact next steps |
| `/clubs` | GET search/locality controls and service-unavailable state |
| `/clubs/[slug]` | Service-unavailable detail and retry/directory actions |
| `/events` | Service-unavailable listing |
| `/events/[slug]` | Service-unavailable detail |
| `/notices` | Service-unavailable listing |
| `/notices/[slug]` | Service-unavailable detail |
| `/achievements` | Current module/unavailable presentation only |
| `/gallery` | Current module/unavailable presentation only |
| `/contact` | Pending approved details, training card, corrections route |
| `/privacy` | Preliminary text, unavailable approved text, both information sections |
| Unknown URL | Root not-found page with working next steps; production HTTP 404 |
| `/admin/login` | Configuration message and invitation-only state |
| `/admin/mfa` | Signed-out state and sign-in next step |
| `/admin/recovery` | Configuration message and return-to-sign-in action |

The detail URLs used `/ui-review-record` as a non-record test slug. They exercise **unavailable data**, not a populated record or a database-confirmed missing record. The unknown page used `/ui-review-missing-page`.

The following protected routes were inventoried, their shared components/forms reviewed in source, and anonymous redirects checked on the production build. They could not be visually inspected behind authentication:

| Route | Access result |
|---|---|
| `/admin` | Sign-in redirect; dashboard unavailable for visual review |
| `/admin/clubs` | Sign-in redirect |
| `/admin/content` | Sign-in redirect |
| `/admin/content/clubs` | Sign-in redirect |
| `/admin/content/clubs/new` | Sign-in redirect |
| `/admin/content/revisions/[id]` | Sign-in redirect |
| `/admin/content/preview/[id]` | Sign-in redirect |
| `/admin/events` | Sign-in redirect |
| `/admin/events/new` | Sign-in redirect |
| `/admin/events/revisions/[id]` | Sign-in redirect |
| `/admin/events/preview/[id]` | Sign-in redirect |
| `/admin/notices` | Sign-in redirect |
| `/admin/notices/new` | Sign-in redirect |
| `/admin/notices/revisions/[id]` | Sign-in redirect |
| `/admin/notices/preview/[id]` | Sign-in redirect |
| `/admin/localities` | Sign-in redirect |
| `/admin/settings` | Sign-in redirect |
| `/admin/staff` | Sign-in redirect |

## Verification evidence

- `npm run lint`: pass.
- `npm run typecheck`: pass.
- `npm run test:unit`: 27/27 pass. Added route-boundary, activity-section, and CSS/JavaScript breakpoint regression coverage; extended existing contrast coverage.
- `npm run build`: pass on Next.js 16.4.0. No package/dependency changes.
- Existing development server at `http://localhost:3000` used for browser review. Production build was served temporarily on port 3001 for HTTP checks and then stopped.
- [Route checks](ui-review/route-checks.json): 192 unique page/theme/width observations, all with one main page heading, no horizontal overflow or overflowing in-flow descendants, no broken loaded images, no unnamed links, and no unlabeled controls in the available UI. These DOM checks supplement the screenshot review; they are not an axe or WCAG conformance audit.
- [Production HTTP checks](ui-review/http-checks.json): 38 expected responses pass. Public/auth pages and local image/icon URLs return 200; unknown URL returns 404; all 18 protected requests redirect to sign-in and carry `no-store` cache controls.
- Keyboard/pointer checks pass: native disclosure Enter/Tab, submenu Escape/focus return, mobile Escape/focus return, focus leaving the submenu, outside pointer close, menu close after navigation/main focus (including selection of the current page), and resize across the 1280px boundary without reopening a stale menu.
- Active-route checks pass for Home, ordinary public pages, nested activity routes, and boundary-safe path matching. Gold section state does not falsely set `aria-current` on a parent page.
- Explicit Light and Dark persist through reload and navigation. System persisted through reload and matched the current dark OS appearance. No browser warning/error was reported in the inspected final page log.
- Full-page screenshots for every available route at 360px and 1440px in both themes are in [ui-review/screens](ui-review/screens/). Review sheets are in [ui-review/sheets](ui-review/sheets/). The updated Privacy captures include the final card spacing.
- [Before desktop](ui-review/before-desktop-dark.jpg), [after desktop](ui-review/after-desktop-dark.jpg), [before mobile](ui-review/before-mobile-dark.jpg), [after mobile](ui-review/screens/home-360-dark.jpg).

## Contact destinations and publication state

Public pages continue to use `getPublicSiteProfile()` and approved published settings. The supplied association values remain in the existing **private seed revision**, and no publication is claimed. The source-derived [contact destination record](ui-review/contact-destinations.json) confirms:

| Contact | Call | WhatsApp |
|---|---|---|
| Primary | `tel:+917870989487` | `https://wa.me/917870989487` |
| Alternative | `tel:+919709011760` | `https://wa.me/919709011760` |

Email remains `mailto:rdta2001@gmail.com`; Instagram, Facebook, and the supplied Maps URL are retained verbatim in the draft. No street address was added. Contact rows now present separate Call and WhatsApp actions and readable numbers. Because the settings are not published in an available database, these populated rows, social links, and directions could not be tested as live rendered data.

## Remaining checks and blockers

1. Configure an appropriate Supabase development/staging instance, apply the existing migrations, and use authorized editor/admin accounts with AAL2. Then inspect the dashboard, editors, review forms, validation/success/conflict states, previews, staff administration, and role variants in both themes and widths. This review did not bypass the staff guard.
2. Load authorized synthetic or approved public records to exercise card/detail layouts, active/inactive clubs, schedules, long published titles/bodies, activity statuses/deadlines, genuine empty-result lists, pagination, and database-confirmed record 404s. The unavailable-state screenshots do not prove those variants.
3. Publish the existing approved settings revision through `/admin/settings` with an authorized administrator after the required publication facts/evidence are complete; reuse the existing revision. Recheck populated Contact/Home/footer and their destinations after publication. Database publication remains blocked by configuration and session availability.
4. The browser exposed viewport overrides but no browser zoom or OS appearance/motion emulation controls. A zoom shortcut caused no viewport/pixel-ratio change. Actual **200% zoom**, live System OS switching, and runtime reduced-motion emulation remain unverified. The 320px reflow matrix and existing reduced-motion CSS/tests pass.
5. Database/security workflow acceptance from earlier milestones remains pending. No claim of full authenticated visual acceptance, production readiness, or new milestone completion is made.

`D:\RDTA` has no `.git` metadata, so Git status/diff tracking was unavailable. Changes were made directly in the existing workspace; no push or deployment was performed.
